import { Hono } from 'hono'
import { z } from 'zod'
import { errorResponse } from '../lib/errors'
import { ok } from '../lib/response'
import { requireRoles } from '../middleware/auth'
import { findInternalUserId } from '../services/auth'
import { createPaymentLink } from '../services/publicPayments'
import {
  changeInvoicePackage,
  generateInvoices,
  getInvoiceDetail,
  listInvoices,
  voidInvoice,
} from '../services/invoices'
import type { AppEnv } from '../types'
import { uuidSchema } from '../lib/schemas'

const monthSchema = z.string().regex(/^\d{4}-\d{2}$/)

const listQuerySchema = z.object({
  periodMonth: monthSchema.optional(),
  status: z
    .enum(['unpaid', 'partial', 'paid', 'void', 'carried_forward'])
    .optional(),
  studentUuid: uuidSchema.optional(),
  q: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  perPage: z.coerce.number().int().min(1).max(100).default(30),
})

const generateSchema = z.object({
  periodMonth: monthSchema,
  studentUuids: z.array(uuidSchema).optional(),
})

const voidSchema = z.object({
  reason: z.string().trim().min(1),
})

const changePackageSchema = z.object({
  packageCode: z.string().trim().min(1).max(40),
})

const errorMessages: Record<string, string> = {
  NOT_FOUND: 'Invois tidak ditemui.',
  ALREADY_VOID: 'Invois ini sudah dibatalkan.',
  INVOICE_PAID: 'Invois yang sudah dibayar tidak boleh diubah.',
  INVOICE_VOID: 'Invois ini sudah dibatalkan.',
  PACKAGE_NOT_FOUND: 'Pakej tidak ditemui.',
  PACKAGE_INACTIVE: 'Pakej ini tidak aktif.',
  AMOUNT_BELOW_PAID:
    'Harga pakej baru lebih rendah daripada jumlah yang telah dibayar.',
}

export const invoiceRoutes = new Hono<AppEnv>()

invoiceRoutes.use('/invoices', requireRoles('operations_admin'))
invoiceRoutes.use('/invoices/*', requireRoles('operations_admin'))

invoiceRoutes.get('/invoices', async (c) => {
  const parsed = listQuerySchema.safeParse(c.req.query())

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Penapis invois tidak sah.',
    )
  }

  return ok(c, await listInvoices(c.env, parsed.data))
})

invoiceRoutes.get('/invoices/:uuid', async (c) => {
  const detail = await getInvoiceDetail(c.env, c.req.param('uuid'))

  if (!detail) {
    return errorResponse(
      c,
      404,
      'NOT_FOUND',
      'invoices.notFound',
      'Invois tidak ditemui.',
    )
  }

  return ok(c, detail)
})

invoiceRoutes.get('/invoices/:uuid/payment-link', async (c) => {
  const result = await createPaymentLink(c.env, c.req.param('uuid'))

  if ('error' in result) {
    const code = result.error ?? 'INVOICE_NOT_FOUND'
    return errorResponse(
      c,
      code === 'INVOICE_NOT_FOUND' ? 404 : 409,
      code,
      'payments.paymentLinkFailed',
      code === 'INVOICE_NOT_FOUND'
        ? 'Invois tidak ditemui.'
        : 'Pautan pembayaran belum dikonfigurasikan.',
    )
  }

  return ok(c, result)
})

invoiceRoutes.post('/invoices/:uuid/void', async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = voidSchema.safeParse(body)

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Sebab pembatalan invois diperlukan.',
    )
  }

  const session = c.get('session')!
  const actorId = (await findInternalUserId(c.env, session.user.id)) ?? 0
  const result = await voidInvoice(
    c.env,
    c.req.param('uuid'),
    parsed.data.reason,
    actorId,
  )

  if ('error' in result) {
    const code = result.error ?? 'NOT_FOUND'
    return errorResponse(
      c,
      code === 'NOT_FOUND' ? 404 : 409,
      code,
      'invoices.voidFailed',
      errorMessages[code] ?? 'Invois tidak dapat dibatalkan.',
    )
  }

  return ok(c, result)
})

invoiceRoutes.patch('/invoices/:uuid/package', async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = changePackageSchema.safeParse(body)

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Pakej invois tidak sah.',
    )
  }

  const result = await changeInvoicePackage(
    c.env,
    c.req.param('uuid'),
    parsed.data.packageCode,
  )

  if ('error' in result) {
    const code = result.error ?? 'NOT_FOUND'
    return errorResponse(
      c,
      code === 'NOT_FOUND' || code === 'PACKAGE_NOT_FOUND' ? 404 : 409,
      code,
      'invoices.packageChangeFailed',
      errorMessages[code] ?? 'Pakej invois tidak dapat diubah.',
    )
  }

  return ok(c, result)
})

invoiceRoutes.post('/invoices/generate', async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = generateSchema.safeParse(body)

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Bulan invois tidak sah.',
    )
  }

  const session = c.get('session')!
  const actorId = (await findInternalUserId(c.env, session.user.id)) ?? 0
  return ok(c, await generateInvoices(c.env, parsed.data, actorId), 201)
})
