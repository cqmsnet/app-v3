import { Hono } from 'hono'
import { z } from 'zod'
import { errorResponse } from '../lib/errors'
import { ok } from '../lib/response'
import type { AppEnv } from '../types'

const healthQuery = z.object({
  verbose: z.enum(['true', 'false']).optional(),
})

export const healthRoutes = new Hono<AppEnv>()

healthRoutes.get('/health', async (c) => {
  const parsed = healthQuery.safeParse(c.req.query())

  if (!parsed.success) {
    return errorResponse(
      c,
      400,
      'VALIDATION_FAILED',
      'errors.validation',
      'The request query is invalid.',
      {
        verbose: 'Expected "true" or "false".',
      },
    )
  }

  let database: 'ok' | 'unavailable' = 'unavailable'

  try {
    const row = await c.env.DB.prepare('SELECT 1 AS ok').first<{ ok: number }>()
    database = row?.ok === 1 ? 'ok' : 'unavailable'
  } catch (error) {
    console.error(
      JSON.stringify({
        level: 'error',
        requestId: c.get('requestId'),
        message: 'D1 health check failed',
        error: error instanceof Error ? error.message : String(error),
      }),
    )
  }

  return ok(c, {
    status: 'ok',
    service: 'cqms-api',
    version: '0.1.0',
    environment: c.env.ENVIRONMENT,
    database,
    time: new Date().toISOString(),
    ...(parsed.data.verbose === 'true' ? { requestId: c.get('requestId') } : {}),
  })
})
