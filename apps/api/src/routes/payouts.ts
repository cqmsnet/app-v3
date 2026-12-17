import { Hono } from 'hono'
import { z } from 'zod'
import { errorResponse } from '../lib/errors'
import { ok } from '../lib/response'
import { requireRoles } from '../middleware/auth'
import { findInternalUserId } from '../services/auth'
import {
  addPayoutProof,
  approvePayout,
  createPayout,
  getPayoutDetail,
  getPayoutReport,
  listPayouts,
  markPayoutPaid,
  PAYOUT_STATUSES,
  submitPayout,
  updatePayout,
  voidPayout,
} from '../services/payouts'
import type { AppEnv } from '../types'
import { uuidSchema } from '../lib/schemas'

const monthSchema = z.string().regex(/^\d{4}-\d{2}$/)

const listQuerySchema = z.object({
  q: z.string().optional(),
  teacherUuid: uuidSchema.optional(),
  status: z.enum(PAYOUT_STATUSES).optional(),
  periodMonth: monthSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  perPage: z.coerce.number().int().min(1).max(100).default(30),
})

const itemSchema = z.object({
  label: z.string().trim().min(1),
  amountSen: z.number().int(),
  note: z.string().trim().nullable().optional(),
})

const createSchema = z.object({
  teacherUuid: uuidSchema,
  periodMonth: monthSchema,
  amountSen: z.number().int().positive(),
  remarks: z.string().trim().nullable().optional(),
  items: z.array(itemSchema).optional(),
})

const updateSchema = z.object({
  amountSen: z.number().int().positive().optional(),
  remarks: z.string().trim().nullable().optional(),
  items: z.array(itemSchema).optional(),
})

const paidSchema = z.object({
  paidAt: z.string().trim().min(1),
  paymentReference: z.string().trim().nullable().optional(),
})

const voidSchema = z.object({
  reason: z.string().trim().min(1),
})

const proofSchema = z.object({
  fileUuid: uuidSchema,
})

const reportQuerySchema = z.object({
  periodMonth: monthSchema,
})

const errorMessages: Record<string, string> = {
  TEACHER_NOT_FOUND: 'Guru tidak ditemui.',
  INVALID_AMOUNT: 'Jumlah payout tidak sah.',
  PAYOUT_EXISTS: 'Payout untuk guru dan bulan ini sudah wujud.',
  NOT_FOUND: 'Payout tidak ditemui.',
  NOT_DRAFT: 'Hanya draf boleh dikemas kini atau dihantar.',
  NOT_SUBMITTED: 'Hanya payout yang dihantar boleh diluluskan.',
  NOT_APPROVED: 'Hanya payout yang diluluskan boleh ditanda dibayar.',
  ALREADY_VOID: 'Payout ini sudah dibatalkan.',
  PAYOUT_PAID: 'Payout yang sudah dibayar tidak boleh dibatalkan.',
  PAYOUT_NOT_FOUND: 'Payout tidak ditemui.',
  PAYOUT_VOID: 'Payout yang dibatalkan tidak boleh menerima bukti.',
  PROOF_NOT_FOUND: 'Fail bukti tidak ditemui.',
  PROOF_EXISTS: 'Fail bukti ini sudah dilampirkan.',
}

export const payoutRoutes = new Hono<AppEnv>()

payoutRoutes.use('/payouts', requireRoles('operations_admin'))
payoutRoutes.use('/payouts/*', requireRoles('operations_admin'))

payoutRoutes.get('/payouts', async (c) => {
  const parsed = listQuerySchema.safeParse(c.req.query())

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Penapis payout tidak sah.',
    )
  }

  return ok(c, await listPayouts(c.env, parsed.data))
})

payoutRoutes.get('/payouts/reports', async (c) => {
  const parsed = reportQuerySchema.safeParse(c.req.query())

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Bulan laporan payout tidak sah.',
    )
  }

  return ok(c, await getPayoutReport(c.env, parsed.data.periodMonth))
})

payoutRoutes.get('/payouts/:uuid', async (c) => {
  const detail = await getPayoutDetail(c.env, c.req.param('uuid'))

  if (!detail) {
    return errorResponse(
      c,
      404,
      'NOT_FOUND',
      'payouts.notFound',
      'Payout tidak ditemui.',
    )
  }

  return ok(c, detail)
})

payoutRoutes.post('/payouts', async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = createSchema.safeParse(body)

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Maklumat payout tidak lengkap atau tidak sah.',
    )
  }

  const session = c.get('session')!
  const actorId = (await findInternalUserId(c.env, session.user.id)) ?? 0
  const result = await createPayout(c.env, parsed.data, actorId)

  if ('error' in result) {
    const code = result.error ?? 'INVALID_AMOUNT'
    return errorResponse(
      c,
      code === 'TEACHER_NOT_FOUND' ? 404 : 409,
      code,
      'payouts.createFailed',
      errorMessages[code] ?? 'Payout tidak dapat dicipta.',
    )
  }

  return ok(c, result, 201)
})

payoutRoutes.patch('/payouts/:uuid', async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = updateSchema.safeParse(body)

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Maklumat payout tidak sah.',
    )
  }

  const result = await updatePayout(c.env, c.req.param('uuid'), parsed.data)

  if ('error' in result) {
    const code = result.error ?? 'NOT_FOUND'
    return errorResponse(
      c,
      code === 'NOT_FOUND' ? 404 : 409,
      code,
      'payouts.updateFailed',
      errorMessages[code] ?? 'Payout tidak dapat dikemas kini.',
    )
  }

  return ok(c, result)
})

payoutRoutes.post('/payouts/:uuid/submit', async (c) => {
  const result = await submitPayout(c.env, c.req.param('uuid'))

  if ('error' in result) {
    const code = result.error ?? 'NOT_FOUND'
    return errorResponse(
      c,
      code === 'NOT_FOUND' ? 404 : 409,
      code,
      'payouts.submitFailed',
      errorMessages[code] ?? 'Payout tidak dapat dihantar.',
    )
  }

  return ok(c, result)
})

payoutRoutes.post('/payouts/:uuid/approve', async (c) => {
  const session = c.get('session')!
  const actorId = (await findInternalUserId(c.env, session.user.id)) ?? 0
  const result = await approvePayout(c.env, c.req.param('uuid'), actorId)

  if ('error' in result) {
    const code = result.error ?? 'NOT_FOUND'
    return errorResponse(
      c,
      code === 'NOT_FOUND' ? 404 : 409,
      code,
      'payouts.approveFailed',
      errorMessages[code] ?? 'Payout tidak dapat diluluskan.',
    )
  }

  return ok(c, result)
})

payoutRoutes.post('/payouts/:uuid/pay', async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = paidSchema.safeParse(body)

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Tarikh bayaran payout diperlukan.',
    )
  }

  const result = await markPayoutPaid(c.env, c.req.param('uuid'), parsed.data)

  if ('error' in result) {
    const code = result.error ?? 'NOT_FOUND'
    return errorResponse(
      c,
      code === 'NOT_FOUND' ? 404 : 409,
      code,
      'payouts.payFailed',
      errorMessages[code] ?? 'Payout tidak dapat ditanda dibayar.',
    )
  }

  return ok(c, result)
})

payoutRoutes.post('/payouts/:uuid/void', async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = voidSchema.safeParse(body)

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Sebab pembatalan payout diperlukan.',
    )
  }

  const result = await voidPayout(c.env, c.req.param('uuid'), parsed.data.reason)

  if ('error' in result) {
    const code = result.error ?? 'NOT_FOUND'
    return errorResponse(
      c,
      code === 'NOT_FOUND' ? 404 : 409,
      code,
      'payouts.voidFailed',
      errorMessages[code] ?? 'Payout tidak dapat dibatalkan.',
    )
  }

  return ok(c, result)
})

payoutRoutes.post('/payouts/:uuid/proofs', async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = proofSchema.safeParse(body)

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Fail bukti diperlukan.',
    )
  }

  const result = await addPayoutProof(
    c.env,
    c.req.param('uuid'),
    parsed.data.fileUuid,
  )

  if ('error' in result) {
    const code = result.error ?? 'PAYOUT_NOT_FOUND'
    return errorResponse(
      c,
      code === 'PAYOUT_NOT_FOUND' || code === 'PROOF_NOT_FOUND' ? 404 : 409,
      code,
      'payouts.proofFailed',
      errorMessages[code] ?? 'Bukti tidak dapat dilampirkan.',
    )
  }

  return ok(c, result, 201)
})
