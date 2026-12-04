import { Hono } from 'hono'
import { handleBillplzWebhook } from '../services/payments'
import type { AppEnv } from '../types'

export const webhookRoutes = new Hono<AppEnv>()

webhookRoutes.post('/webhooks/billplz', async (c) => {
  const body = await c.req.parseBody().catch(() => null)

  if (!body) {
    return c.json({ error: 'INVALID_PAYLOAD' }, 400)
  }

  const fields: Record<string, string> = {}
  for (const [key, value] of Object.entries(body)) {
    if (typeof value === 'string') fields[key] = value
  }

  const result = await handleBillplzWebhook(c.env, fields)

  if ('error' in result) {
    const status =
      result.error === 'INVALID_SIGNATURE'
        ? 401
        : result.error === 'PAYMENT_NOT_FOUND'
          ? 404
          : 400
    return c.json({ error: result.error }, status)
  }

  return c.json(result)
})
