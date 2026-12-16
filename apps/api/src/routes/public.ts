import { Hono } from 'hono'
import { errorResponse } from '../lib/errors'
import { ok } from '../lib/response'
import { createBayarcashIntent } from '../services/payments'
import {
  getPublicInvoiceSummary,
  getPublicReceiptSummary,
  readPaymentToken,
  readReceiptToken,
} from '../services/publicPayments'
import type { AppEnv } from '../types'

const errorMessages: Record<string, string> = {
  PAYMENT_LINK_NOT_CONFIGURED: 'Pautan pembayaran belum dikonfigurasikan.',
  BAYARCASH_NOT_CONFIGURED: 'Bayaran FPX belum dikonfigurasikan.',
  BAYARCASH_FAILED: 'Pautan pembayaran FPX tidak dapat dicipta.',
  INVOICE_PAID: 'Invois ini sudah dibayar.',
  INVOICE_VOID: 'Invois ini telah dibatalkan.',
}

export const publicRoutes = new Hono<AppEnv>()

publicRoutes.get('/public/invoices/:token', async (c) => {
  const invoiceUuid = await readPaymentToken(c.env, c.req.param('token'))

  if (!invoiceUuid) {
    return errorResponse(
      c,
      404,
      'NOT_FOUND',
      'errors.notFound',
      'Pautan pembayaran tidak sah.',
    )
  }

  const summary = await getPublicInvoiceSummary(c.env, invoiceUuid)

  if (!summary) {
    return errorResponse(
      c,
      404,
      'NOT_FOUND',
      'errors.notFound',
      'Invois tidak ditemui.',
    )
  }

  return ok(c, summary)
})

publicRoutes.get('/public/receipts/:token', async (c) => {
  const receiptUuid = await readReceiptToken(c.env, c.req.param('token'))

  if (!receiptUuid) {
    return errorResponse(
      c,
      404,
      'NOT_FOUND',
      'errors.notFound',
      'Pautan resit tidak sah.',
    )
  }

  const summary = await getPublicReceiptSummary(c.env, receiptUuid)

  if (!summary) {
    return errorResponse(
      c,
      404,
      'NOT_FOUND',
      'errors.notFound',
      'Resit tidak ditemui.',
    )
  }

  return ok(c, summary)
})

publicRoutes.post('/public/invoices/:token/bayarcash', async (c) => {
  const token = c.req.param('token')
  const invoiceUuid = await readPaymentToken(c.env, token)

  if (!invoiceUuid) {
    return errorResponse(
      c,
      404,
      'NOT_FOUND',
      'errors.notFound',
      'Pautan pembayaran tidak sah.',
    )
  }

  const body = (await c.req.json().catch(() => null)) as {
    forceNew?: boolean
  } | null

  const result = await createBayarcashIntent(c.env, invoiceUuid, {
    returnUrl: `${c.env.APP_ORIGIN}/pay/${token}?return=1`,
    forceNew: body?.forceNew === true,
  })

  if ('error' in result) {
    const code = result.error ?? 'BAYARCASH_FAILED'
    return errorResponse(
      c,
      code === 'INVOICE_NOT_FOUND' ? 404 : 409,
      code,
      'payments.bayarcashFailed',
      errorMessages[code] ?? 'Pautan pembayaran FPX tidak dapat dicipta.',
    )
  }

  return ok(
    c,
    {
      url: result.url,
      amountSen: result.amountSen,
      existing: result.existing,
    },
    201,
  )
})
