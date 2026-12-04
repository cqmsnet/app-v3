import { Hono } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { z } from 'zod'
import { errorResponse } from '../lib/errors'
import { verifyPassword } from '../lib/password'
import { ok } from '../lib/response'
import {
  acceptInvite,
  createWebSession,
  findSession,
  findUserByEmail,
  getRolesForUser,
  revokeSession,
  roleLabelFor,
  SESSION_COOKIE,
  toSessionUser,
  updatePasswordHash,
} from '../services/auth'
import type { AppEnv } from '../types'

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
})

const acceptInviteSchema = z.object({
  token: z.string().min(16),
  password: z.string().min(12),
})

export const authRoutes = new Hono<AppEnv>()

authRoutes.post('/auth/login', async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = loginSchema.safeParse(body)

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Sila masukkan e-mel dan kata laluan yang sah.',
    )
  }

  const user = await findUserByEmail(c.env, parsed.data.email)

  if (!user || !user.passwordHash || user.status !== 'active') {
    return errorResponse(
      c,
      401,
      'INVALID_CREDENTIALS',
      'auth.invalidCredentials',
      'E-mel atau kata laluan tidak sah.',
    )
  }

  const verification = await verifyPassword(
    parsed.data.password,
    user.passwordHash,
  )

  if (!verification.valid) {
    return errorResponse(
      c,
      401,
      'INVALID_CREDENTIALS',
      'auth.invalidCredentials',
      'E-mel atau kata laluan tidak sah.',
    )
  }

  if (verification.needsRehash && verification.newHash) {
    await updatePasswordHash(c.env, user.id, verification.newHash)
  }

  const roleRows = await getRolesForUser(c.env, user.id)
  const roleCodes = roleRows.map((role) => role.code)
  const session = await createWebSession(c.env, user.id, roleCodes)

  setCookie(c, SESSION_COOKIE, session.token, {
    httpOnly: true,
    secure: c.env.ENVIRONMENT === 'production',
    sameSite: 'Lax',
    path: '/',
    maxAge: session.maxAgeSeconds,
  })

  return ok(c, {
    user: toSessionUser(user),
    roles: roleCodes,
    roleLabel: roleLabelFor(roleCodes),
    expiresAt: session.expiresAt.toISOString(),
  })
})

authRoutes.get('/session', async (c) => {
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

  return ok(c, session)
})

authRoutes.post('/auth/accept-invite', async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = acceptInviteSchema.safeParse(body)

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Kata laluan mesti sekurang-kurangnya 12 aksara.',
    )
  }

  const result = await acceptInvite(
    c.env,
    parsed.data.token,
    parsed.data.password,
  )

  if (!result) {
    return errorResponse(
      c,
      400,
      'INVITE_INVALID',
      'auth.inviteInvalid',
      'Pautan jemputan tidak sah atau telah tamat tempoh.',
    )
  }

  return ok(c, result)
})

authRoutes.post('/auth/logout', async (c) => {
  const token = getCookie(c, SESSION_COOKIE)

  if (token) {
    await revokeSession(c.env, token)
  }

  deleteCookie(c, SESSION_COOKIE, { path: '/' })

  return ok(c, { loggedOut: true })
})
