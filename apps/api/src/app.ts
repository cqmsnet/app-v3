import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { ApiError, errorResponse } from './lib/errors'
import { requireAuth } from './middleware/auth'
import { requestId } from './middleware/request-id'
import { apiRoutes } from './routes'
import type { AppEnv } from './types'

export const app = new Hono<AppEnv>()

app.use('*', requestId)

app.use(
  '/api/*',
  cors({
    origin: (origin, c) => {
      if (origin === c.env.APP_ORIGIN) return origin
      if (c.env.ENVIRONMENT !== 'production' && origin === 'http://localhost:5177') {
        return origin
      }
      return ''
    },
    credentials: true,
    allowHeaders: [
      'Content-Type',
      'Authorization',
      'Idempotency-Key',
      'X-CSRF-Token',
      'X-Request-Id',
      'X-CQMS-View-Mode',
    ],
    exposeHeaders: ['X-Request-Id'],
  }),
)

app.get('/', (c) =>
  c.json({
    service: 'cqms-api',
    version: '0.1.0',
    docs: '/api/v1/meta',
    health: '/api/v1/health',
  }),
)

app.use('/api/v1/*', async (c, next) => {
  const path = c.req.path
  const isPublic =
    path === '/api/v1/health' ||
    path === '/api/v1/meta' ||
    path.startsWith('/api/v1/meta/') ||
    path.startsWith('/api/v1/auth/') ||
    path.startsWith('/api/v1/public/') ||
    path.startsWith('/api/v1/webhooks/')

  if (isPublic) return next()
  return requireAuth(c, async () => {
    const session = c.get('session')
    const requested = c.req.header('X-CQMS-View-Mode')
    const canUseTeacherMode =
      Boolean(session?.teacherUuid) &&
      (session?.roles.includes('supervisor') ||
        session?.roles.includes('teacher'))
    c.set(
      'viewMode',
      requested === 'teacher' && canUseTeacherMode ? 'teacher' : 'supervisor',
    )
    await next()
  })
})

app.route('/api/v1', apiRoutes)

app.notFound((c) =>
  errorResponse(
    c,
    404,
    'NOT_FOUND',
    'errors.notFound',
    'The requested resource was not found.',
  ),
)

app.onError((error, c) => {
  if (error instanceof ApiError) {
    return errorResponse(
      c,
      error.status,
      error.code,
      error.messageKey,
      error.message,
      error.fields,
    )
  }

  console.error(
    JSON.stringify({
      level: 'error',
      requestId: c.get('requestId'),
      message: error.message,
      stack: error.stack,
    }),
  )

  return errorResponse(
    c,
    500,
    'INTERNAL_ERROR',
    'errors.internal',
    'An unexpected error occurred.',
  )
})
