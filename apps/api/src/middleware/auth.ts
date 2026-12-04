import { getCookie } from 'hono/cookie'
import type { MiddlewareHandler } from 'hono'
import { findSession, SESSION_COOKIE } from '../services/auth'
import type { AppEnv } from '../types'
import { errorResponse } from '../lib/errors'

export const requireAuth: MiddlewareHandler<AppEnv> = async (c, next) => {
  const token = getCookie(c, SESSION_COOKIE)

  if (!token) {
    return errorResponse(
      c,
      401,
      'UNAUTHENTICATED',
      'auth.required',
      'Sila log masuk untuk meneruskan.',
    )
  }

  const session = await findSession(c.env, token)

  if (!session) {
    return errorResponse(
      c,
      401,
      'SESSION_EXPIRED',
      'auth.sessionExpired',
      'Sesi anda telah tamat. Sila log masuk semula.',
    )
  }

  c.set('session', session)
  await next()
}

export function requireRoles(...allowedRoles: string[]): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const session = c.get('session')

    if (!session) {
      return errorResponse(
        c,
        401,
        'UNAUTHENTICATED',
        'auth.required',
        'Sila log masuk untuk meneruskan.',
      )
    }

    if (
      !session.roles.includes('super_admin') &&
      !allowedRoles.some((role) => session.roles.includes(role))
    ) {
      return errorResponse(
        c,
        403,
        'FORBIDDEN',
        'errors.forbidden',
        'Anda tiada akses untuk tindakan ini.',
      )
    }

    await next()
  }
}
