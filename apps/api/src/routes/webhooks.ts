import { Hono } from 'hono'
import { handleBayarcashWebhook } from '../services/payments'
import type { AppEnv } from '../types'

export const webhookRoutes = new Hono<AppEnv>()

webhookRoutes.post('/webhooks/bayarcash', async (c) => {
  const contentType = c.req.header('content-type') ?? ''
  const fields: Record<string, string> = {}

  if (contentType.includes('application/json')) {
    const body = await c.req.json().catch(() => null)

    if (!body || typeof body !== 'object') {
      return c.json({ error: 'INVALID_PAYLOAD' }, 400)
    }

    for (const [key, value] of Object.entries(body as Record<string, unknown>)) {
      fields[key] = value === null || value === undefined ? '' : String(value)
    }
  } else {
    const body = await c.req.parseBody().catch(() => null)

    if (!body) {
      return c.json({ error: 'INVALID_PAYLOAD' }, 400)
    }

    for (const [key, value] of Object.entries(body)) {
      if (typeof value === 'string') fields[key] = value
    }
  }

  const result = await handleBayarcashWebhook(c.env, fields)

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
