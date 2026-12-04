import { Hono } from 'hono'
import { APP } from '@cqms/shared'
import { ok } from '../lib/response'
import type { AppEnv } from '../types'

export const metaRoutes = new Hono<AppEnv>()

metaRoutes.get('/meta', (c) =>
  ok(c, {
    app: APP,
    version: '0.1.0',
    environment: c.env.ENVIRONMENT,
  }),
)
