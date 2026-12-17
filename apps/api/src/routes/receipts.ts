import { Hono } from 'hono'
import { z } from 'zod'
import { errorResponse } from '../lib/errors'
import { ok } from '../lib/response'
import { requireRoles } from '../middleware/auth'
import {
  getReceiptDetail,
  listReceipts,
  voidReceipt,
} from '../services/receipts'
import { createReceiptPaymentLink } from '../services/publicPayments'
import type { AppEnv } from '../types'
import { uuidSchema } from '../lib/schemas'

const listQuerySchema = z.object({
  periodMonth: z.string().regex(/^\d{4}-\d{2}$/).optional(),
  periodYear: z.string().regex(/^\d{4}$/).optional(),
  studentUuid: uuidSchema.optional(),
  invoiceUuid: uuidSchema.optional(),
  q: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  perPage: z.coerce.number().int().min(1).max(100).default(30),
})

export const receiptRoutes = new Hono<AppEnv>()

receiptRoutes.use('/receipts', requireRoles('operations_admin'))
receiptRoutes.use('/receipts/*', requireRoles('operations_admin'))

receiptRoutes.get('/receipts', async (c) => {
  const parsed = listQuerySchema.safeParse(c.req.query())

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Penapis resit tidak sah.',
    )
  }

  return ok(c, await listReceipts(c.env, parsed.data))
})

receiptRoutes.get('/receipts/:uuid', async (c) => {
  const detail = await getReceiptDetail(c.env, c.req.param('uuid'))

  if (!detail) {
    return errorResponse(
      c,
      404,
      'NOT_FOUND',
      'receipts.notFound',
      'Resit tidak ditemui.',
    )
  }

  return ok(c, detail)
})

receiptRoutes.get('/receipts/:uuid/share-link', async (c) => {
  const result = await createReceiptPaymentLink(c.env, c.req.param('uuid'))

  if ('error' in result) {
    const code = result.error ?? 'RECEIPT_NOT_FOUND'
    return errorResponse(
      c,
      code === 'RECEIPT_NOT_FOUND' ? 404 : 409,
      code,
      'receipts.shareLinkFailed',
      code === 'RECEIPT_NOT_FOUND'
        ? 'Resit tidak ditemui.'
        : code === 'RECEIPT_VOID'
          ? 'Resit yang dibatalkan tidak boleh dikongsi.'
          : 'Pautan resit belum dikonfigurasikan.',
    )
  }

  return ok(c, result)
})

receiptRoutes.post('/receipts/:uuid/void', async (c) => {
  const result = await voidReceipt(c.env, c.req.param('uuid'))

  if ('error' in result) {
    return errorResponse(
      c,
      result.error === 'NOT_FOUND' ? 404 : 409,
      result.error ?? 'NOT_FOUND',
      'receipts.voidFailed',
      result.error === 'ALREADY_VOID'
        ? 'Resit ini sudah dibatalkan.'
        : 'Resit tidak ditemui.',
    )
  }

  return ok(c, result)
})
