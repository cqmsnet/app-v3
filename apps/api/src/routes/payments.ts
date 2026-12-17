import { Hono } from 'hono'
import { z } from 'zod'
import { errorResponse } from '../lib/errors'
import { ok } from '../lib/response'
import { requireRoles } from '../middleware/auth'
import { findInternalUserId } from '../services/auth'
import {
  createManualPayment,
  getFinanceReport,
  getPaymentDetail,
  getPaymentReconciliation,
  listPayments,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  updatePaymentPaidDate,
} from '../services/payments'
import type { AppEnv } from '../types'
import { uuidSchema } from '../lib/schemas'

const monthSchema = z.string().regex(/^\d{4}-\d{2}$/)

const listQuerySchema = z.object({
  periodMonth: monthSchema.optional(),
  status: z.enum(PAYMENT_STATUSES).optional(),
  method: z.enum(PAYMENT_METHODS).optional(),
  invoiceUuid: uuidSchema.optional(),
  studentUuid: uuidSchema.optional(),
  q: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  perPage: z.coerce.number().int().min(1).max(100).default(30),
})

const createSchema = z.object({
  invoiceUuid: uuidSchema,
  amountSen: z.number().int().positive(),
  method: z.enum(['cash', 'bank_transfer', 'manual']),
  paidAt: z.string().trim().nullable().optional(),
  vendorReference: z.string().trim().nullable().optional(),
  proofFileUuid: uuidSchema.nullable().optional(),
})

const monthQuerySchema = z.object({
  periodMonth: monthSchema,
})

const paidDateSchema = z.object({
  paidAt: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/),
})

const errorMessages: Record<string, string> = {
  INVALID_AMOUNT: 'Jumlah bayaran tidak sah.',
  INVOICE_NOT_FOUND: 'Invois tidak ditemui.',
  INVOICE_VOID: 'Invois telah dibatalkan.',
  INVOICE_PAID: 'Invois sudah dibayar.',
  OVERPAYMENT: 'Jumlah bayaran melebihi baki invois.',
  PROOF_NOT_FOUND: 'Fail bukti tidak ditemui.',
}

export const paymentRoutes = new Hono<AppEnv>()

paymentRoutes.use('/payments', requireRoles('operations_admin'))
paymentRoutes.use('/payments/*', requireRoles('operations_admin'))
paymentRoutes.use('/reports/finance', requireRoles('operations_admin'))

paymentRoutes.get('/payments', async (c) => {
  const parsed = listQuerySchema.safeParse(c.req.query())

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Penapis bayaran tidak sah.',
    )
  }

  return ok(c, await listPayments(c.env, parsed.data))
})

paymentRoutes.get('/payments/reconciliation', async (c) => {
  const parsed = monthQuerySchema.safeParse(c.req.query())

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Bulan rekonsiliasi bayaran tidak sah.',
    )
  }

  return ok(
    c,
    await getPaymentReconciliation(c.env, parsed.data.periodMonth),
  )
})

paymentRoutes.get('/payments/:uuid', async (c) => {
  const detail = await getPaymentDetail(c.env, c.req.param('uuid'))

  if (!detail) {
    return errorResponse(
      c,
      404,
      'NOT_FOUND',
      'payments.notFound',
      'Bayaran tidak ditemui.',
    )
  }

  return ok(c, detail)
})

paymentRoutes.post('/payments', async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = createSchema.safeParse(body)

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Maklumat bayaran tidak lengkap atau tidak sah.',
    )
  }

  const session = c.get('session')!
  const actorId = (await findInternalUserId(c.env, session.user.id)) ?? 0
  const result = await createManualPayment(c.env, parsed.data, actorId)

  if ('error' in result) {
    const code = result.error ?? 'INVALID_AMOUNT'
    return errorResponse(
      c,
      code === 'INVOICE_NOT_FOUND' || code === 'PROOF_NOT_FOUND' ? 404 : 409,
      code,
      'payments.createFailed',
      errorMessages[code] ?? 'Bayaran tidak dapat direkodkan.',
    )
  }

  return ok(c, result, 201)
})

paymentRoutes.patch('/payments/:uuid', async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = paidDateSchema.safeParse(body)

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Tarikh bayaran tidak sah.',
    )
  }

  const session = c.get('session')!
  const actorId = (await findInternalUserId(c.env, session.user.id)) ?? 0
  const result = await updatePaymentPaidDate(
    c.env,
    c.req.param('uuid'),
    parsed.data.paidAt,
    actorId,
    c.get('requestId'),
  )

  if ('error' in result) {
    return errorResponse(
      c,
      404,
      'NOT_FOUND',
      'payments.notFound',
      'Bayaran tidak ditemui.',
    )
  }

  return ok(c, result)
})

paymentRoutes.get('/reports/finance', async (c) => {
  const parsed = monthQuerySchema.safeParse(c.req.query())

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Bulan laporan kewangan tidak sah.',
    )
  }

  return ok(c, await getFinanceReport(c.env, parsed.data.periodMonth))
})
