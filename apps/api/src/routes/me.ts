import { Hono } from 'hono'
import { errorResponse } from '../lib/errors'
import { ok } from '../lib/response'
import { requireAuth } from '../middleware/auth'
import { findInternalUserId } from '../services/auth'
import { getMyPayouts } from '../services/payouts'
import type { AppEnv } from '../types'

export const meRoutes = new Hono<AppEnv>()

meRoutes.use('*', requireAuth)

meRoutes.get('/me/payouts', async (c) => {
  const session = c.get('session')!
  const actorId = await findInternalUserId(c.env, session.user.id)

  if (!actorId) {
    return errorResponse(
      c,
      404,
      'NOT_TEACHER',
      'payouts.notTeacher',
      'Profil guru tidak ditemui.',
    )
  }

  const result = await getMyPayouts(c.env, actorId)

  if ('error' in result) {
    return errorResponse(
      c,
      404,
      'NOT_TEACHER',
      'payouts.notTeacher',
      'Profil guru tidak ditemui.',
    )
  }

  return ok(c, result)
})
