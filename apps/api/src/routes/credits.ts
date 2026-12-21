import { Hono } from 'hono'
import { z } from 'zod'
import { errorResponse } from '../lib/errors'
import { ok } from '../lib/response'
import { requireRoles } from '../middleware/auth'
import { findInternalUserId } from '../services/auth'
import {
  burnCredit,
  CREDIT_REASONS,
  getCarryForwardPreview,
  getCreditAccount,
  getCreditReconciliation,
  getMonthlyCreditsReport,
  listCreditLedger,
  manualAdjustment,
  reverseCreditEntry,
  runCarryForward,
  runMonthlyGrant,
} from '../services/credits'
import type { AppEnv } from '../types'
import { uuidSchema } from '../lib/schemas'

const monthSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Bulan mesti dalam format YYYY-MM.')
const studentUuidsSchema = z.array(uuidSchema).optional()

const ledgerQuerySchema = z.object({
  studentUuid: uuidSchema.optional(),
  month: monthSchema.optional(),
  reason: z.enum(CREDIT_REASONS).optional(),
  q: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  perPage: z.coerce.number().int().min(1).max(100).default(30),
})

const adjustmentSchema = z.object({
  studentUuid: uuidSchema,
  delta: z.number().int().refine((value) => value !== 0),
  periodMonth: monthSchema,
  note: z.string().trim().min(1),
  refId: z.string().trim().nullable().optional(),
  idempotencyKey: z.string().trim().nullable().optional(),
})

const burnSchema = z.object({
  studentUuid: uuidSchema,
  amount: z.number().int().positive(),
  periodMonth: monthSchema,
  note: z.string().trim().min(1),
})

const reversalSchema = z.object({
  entryId: z.number().int().positive(),
  note: z.string().trim().min(1),
})

const grantSchema = z.object({
  periodMonth: monthSchema,
  studentUuids: studentUuidsSchema,
})

const carryForwardPreviewSchema = z.object({
  studentUuid: uuidSchema,
  fromMonth: monthSchema,
})

const carryForwardSchema = z.object({
  studentUuid: uuidSchema,
  fromMonth: monthSchema,
  amount: z.number().int().positive(),
})

const reconciliationQuerySchema = z.object({
  periodMonth: monthSchema,
})

const monthlyReportQuerySchema = z.object({
  periodMonth: monthSchema,
})

const errorMessages: Record<string, string> = {
  STUDENT_NOT_FOUND: 'Pelajar tidak ditemui.',
  INVALID_DELTA: 'Jumlah pelarasan tidak boleh sifar.',
  INVALID_AMOUNT: 'Jumlah carry-forward mesti lebih daripada sifar.',
  NOT_FOUND: 'Entri kredit tidak ditemui.',
  ALREADY_REVERSAL: 'Entri ini ialah pembalikan dan tidak boleh dibalikkan lagi.',
  STUDENT_INACTIVE: 'Hanya pelajar aktif boleh menjalani carry-forward.',
  NO_CREDIT_TO_CARRY: 'Tiada baki kredit untuk dibawa ke bulan hadapan.',
  AMOUNT_EXCEEDS_BALANCE: 'Jumlah carry-forward melebihi baki belum guna.',
  ALREADY_CONFIRMED:
    'Carry-forward untuk pelajar dan bulan ini telah disahkan dan tidak boleh diubah.',
  FUTURE_MONTH:
    'Carry-forward hanya boleh disahkan untuk bulan semasa atau bulan lalu.',
}

export const creditRoutes = new Hono<AppEnv>()

const creditViewerRoles = requireRoles('operations_admin', 'supervisor')

creditRoutes.get('/credits/ledger', creditViewerRoles, async (c) => {
  const parsed = ledgerQuerySchema.safeParse(c.req.query())

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Penapis ledger kredit tidak sah.',
    )
  }

  const result = await listCreditLedger(c.env, parsed.data)

  if ('error' in result) {
    return errorResponse(
      c,
      404,
      'STUDENT_NOT_FOUND',
      'credits.studentNotFound',
      errorMessages.STUDENT_NOT_FOUND ?? 'Pelajar tidak ditemui.',
    )
  }

  return ok(c, result)
})

creditRoutes.get('/credits/account/:studentUuid', creditViewerRoles, async (c) => {
  const result = await getCreditAccount(c.env, c.req.param('studentUuid'))

  if ('error' in result) {
    return errorResponse(
      c,
      404,
      'STUDENT_NOT_FOUND',
      'credits.studentNotFound',
      errorMessages.STUDENT_NOT_FOUND ?? 'Pelajar tidak ditemui.',
    )
  }

  return ok(c, result)
})

creditRoutes.post('/credits/adjustments', requireRoles('operations_admin'), async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = adjustmentSchema.safeParse(body)

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Pelarasan kredit tidak lengkap atau tidak sah.',
    )
  }

  const session = c.get('session')!
  const actorId = (await findInternalUserId(c.env, session.user.id)) ?? 0
  const result = await manualAdjustment(c.env, parsed.data, actorId)

  if ('error' in result) {
    const code = result.error ?? 'INVALID_DELTA'
    return errorResponse(
      c,
      code === 'STUDENT_NOT_FOUND' ? 404 : 422,
      code,
      'credits.adjustmentFailed',
      errorMessages[code] ?? 'Pelarasan tidak dapat disimpan.',
    )
  }

  return ok(c, result, 201)
})

creditRoutes.post('/credits/burn', requireRoles('operations_admin'), async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = burnSchema.safeParse(body)

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Maklumat burn tidak lengkap atau tidak sah.',
    )
  }

  const session = c.get('session')!
  const actorId = (await findInternalUserId(c.env, session.user.id)) ?? 0
  const result = await burnCredit(c.env, parsed.data, actorId)

  if ('error' in result) {
    const code = result.error ?? 'INVALID_AMOUNT'
    return errorResponse(
      c,
      code === 'STUDENT_NOT_FOUND' ? 404 : 422,
      code,
      'credits.burnFailed',
      errorMessages[code] ?? 'Burn tidak dapat disimpan.',
    )
  }

  return ok(c, result, 201)
})

creditRoutes.post('/credits/reversals', requireRoles('operations_admin'), async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = reversalSchema.safeParse(body)

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Pembalikan kredit memerlukan entri dan sebab.',
    )
  }

  const session = c.get('session')!
  const actorId = (await findInternalUserId(c.env, session.user.id)) ?? 0
  const result = await reverseCreditEntry(
    c.env,
    parsed.data.entryId,
    parsed.data.note,
    actorId,
  )

  if ('error' in result) {
    const code = result.error ?? 'NOT_FOUND'
    return errorResponse(
      c,
      code === 'NOT_FOUND' ? 404 : 409,
      code,
      'credits.reverseFailed',
      errorMessages[code] ?? 'Entri tidak dapat dibalikkan.',
    )
  }

  return ok(c, result, 201)
})

creditRoutes.post('/credits/grants', requireRoles('operations_admin'), async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = grantSchema.safeParse(body)

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Bulan geran kredit tidak sah.',
    )
  }

  const session = c.get('session')!
  const actorId = (await findInternalUserId(c.env, session.user.id)) ?? 0
  return ok(c, await runMonthlyGrant(c.env, parsed.data, actorId))
})

creditRoutes.get(
  '/credits/carry-forward/preview',
  requireRoles('operations_admin'),
  async (c) => {
    const parsed = carryForwardPreviewSchema.safeParse(c.req.query())

    if (!parsed.success) {
      return errorResponse(
        c,
        422,
        'VALIDATION_FAILED',
        'errors.validation',
        'Bulan carry-forward tidak sah.',
      )
    }

    const result = await getCarryForwardPreview(c.env, parsed.data)
    if ('error' in result) {
      const code = result.error ?? 'CARRY_FORWARD_PREVIEW_FAILED'
      return errorResponse(
        c,
        code === 'STUDENT_NOT_FOUND' ? 404 : 422,
        code,
        'credits.carryForwardPreviewFailed',
        errorMessages[code] ?? 'Pratonton carry-forward tidak dapat dimuatkan.',
      )
    }

    return ok(c, result)
  },
)

creditRoutes.post(
  '/credits/carry-forward',
  requireRoles('operations_admin'),
  async (c) => {
    const body = await c.req.json().catch(() => null)
    const parsed = carryForwardSchema.safeParse(body)

    if (!parsed.success) {
      return errorResponse(
        c,
        422,
        'VALIDATION_FAILED',
        'errors.validation',
        'Jumlah atau bulan carry-forward tidak sah.',
      )
    }

    const session = c.get('session')!
    const actorId = (await findInternalUserId(c.env, session.user.id)) ?? 0
    const result = await runCarryForward(c.env, parsed.data, actorId)

    if ('error' in result) {
      const code = result.error ?? 'CARRY_FORWARD_FAILED'
      const status =
        code === 'STUDENT_NOT_FOUND'
          ? 404
          : code === 'ALREADY_CONFIRMED'
            ? 409
            : 422
      return errorResponse(
        c,
        status,
        code,
        'credits.carryForwardFailed',
        errorMessages[code] ?? 'Carry-forward tidak dapat dijalankan.',
      )
    }

    return ok(c, result, 201)
  },
)

creditRoutes.get(
  '/credits/monthly',
  requireRoles('operations_admin', 'supervisor', 'teacher'),
  async (c) => {
    const parsed = monthlyReportQuerySchema.safeParse(c.req.query())

    if (!parsed.success) {
      return errorResponse(
        c,
        422,
        'VALIDATION_FAILED',
        'errors.validation',
        'Bulan laporan kredit tidak sah.',
      )
    }

    const session = c.get('session')!
    const teacherScoped = c.get('viewMode') === 'teacher'
    if (teacherScoped && !session.teacherUuid) {
      return errorResponse(
        c,
        403,
        'FORBIDDEN',
        'errors.forbidden',
        'Profil guru tidak ditemui.',
      )
    }

    return ok(
      c,
      await getMonthlyCreditsReport(c.env, {
        periodMonth: parsed.data.periodMonth,
        teacherUuid: teacherScoped ? session.teacherUuid : null,
      }),
    )
  },
)

creditRoutes.get('/credits/reconciliation', creditViewerRoles, async (c) => {
  const parsed = reconciliationQuerySchema.safeParse(c.req.query())

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Bulan rekonsiliasi tidak sah.',
    )
  }

  return ok(c, await getCreditReconciliation(c.env, parsed.data.periodMonth))
})
