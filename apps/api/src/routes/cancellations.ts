import { Hono } from 'hono'
import { z } from 'zod'
import { errorResponse } from '../lib/errors'
import { ok } from '../lib/response'
import { requireRoles } from '../middleware/auth'
import { findInternalUserId } from '../services/auth'
import {
  CANCELED_BY,
  CANCELLATION_STATUSES,
  createCancellation,
  getCancellationDetail,
  listCancellations,
  updateCancellation,
} from '../services/cancellations'
import type { AppEnv } from '../types'
import { uuidSchema } from '../lib/schemas'

const listQuerySchema = z.object({
  q: z.string().optional(),
  classUuid: uuidSchema.optional(),
  studentUuid: uuidSchema.optional(),
  teacherUuid: uuidSchema.optional(),
  status: z.enum(CANCELLATION_STATUSES).optional(),
  month: z.string().regex(/^\d{4}-\d{2}$/).optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  page: z.coerce.number().int().min(1).default(1),
  perPage: z.coerce.number().int().min(1).max(100).default(30),
})

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const timeSchema = z.string().regex(/^\d{2}:\d{2}$/)

const createSchema = z.object({
  classUuid: uuidSchema,
  date: dateSchema,
  canceledBy: z.enum(CANCELED_BY),
  reason: z.string().trim().min(1),
  newDate: dateSchema.nullable().optional(),
  newTime: timeSchema.nullable().optional(),
  followUpAt: z.string().trim().nullable().optional(),
  followUpRemarks: z.string().trim().nullable().optional(),
})

const updateSchema = z.object({
  canceledBy: z.enum(CANCELED_BY).optional(),
  reason: z.string().trim().min(1).optional(),
  newDate: dateSchema.nullable().optional(),
  newTime: timeSchema.nullable().optional(),
  status: z.enum(CANCELLATION_STATUSES).optional(),
  followUpAt: z.string().trim().nullable().optional(),
  followUpRemarks: z.string().trim().nullable().optional(),
})

const errorMessages: Record<string, string> = {
  INVALID_DATE: 'Tarikh pembatalan tidak sah.',
  INVALID_NEW_DATE: 'Tarikh jadual semula tidak sah.',
  INVALID_NEW_TIME: 'Masa jadual semula tidak sah.',
  NEW_DATE_REQUIRED: 'Tarikh baru diperlukan apabila masa baru diisi.',
  CLASS_NOT_FOUND: 'Kelas tidak ditemui.',
  CLASS_NOT_ACTIVE: 'Hanya kelas aktif boleh dibatalkan.',
  LESSON_EXISTS: 'Pelajaran untuk tarikh ini sudah wujud.',
  CANCELLATION_EXISTS: 'Pembatalan untuk kelas dan tarikh ini sudah wujud.',
  NOT_FOUND: 'Pembatalan tidak ditemui.',
}

export const cancellationRoutes = new Hono<AppEnv>()

cancellationRoutes.use('/cancellations', requireRoles('operations_admin', 'supervisor'))
cancellationRoutes.use('/cancellations/*', requireRoles('operations_admin', 'supervisor'))

cancellationRoutes.get('/cancellations', async (c) => {
  const parsed = listQuerySchema.safeParse(c.req.query())

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Penapis pembatalan tidak sah.',
    )
  }

  return ok(c, await listCancellations(c.env, parsed.data))
})

cancellationRoutes.get('/cancellations/:uuid', async (c) => {
  const detail = await getCancellationDetail(c.env, c.req.param('uuid'))

  if (!detail) {
    return errorResponse(
      c,
      404,
      'NOT_FOUND',
      'cancellations.notFound',
      'Pembatalan tidak ditemui.',
    )
  }

  return ok(c, detail)
})

cancellationRoutes.post('/cancellations', async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = createSchema.safeParse(body)

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Maklumat pembatalan tidak lengkap atau tidak sah.',
    )
  }

  const session = c.get('session')!
  const actorId = (await findInternalUserId(c.env, session.user.id)) ?? 0
  const result = await createCancellation(c.env, parsed.data, actorId)

  if ('error' in result) {
    const code = result.error ?? 'INVALID_DATE'
    return errorResponse(
      c,
      code === 'CLASS_NOT_FOUND' ? 404 : 409,
      code,
      'cancellations.createFailed',
      errorMessages[code] ?? 'Pembatalan tidak dapat dicipta.',
    )
  }

  return ok(c, result, 201)
})

cancellationRoutes.patch('/cancellations/:uuid', async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = updateSchema.safeParse(body)

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Maklumat pembatalan tidak sah.',
    )
  }

  const session = c.get('session')!
  const actorId = (await findInternalUserId(c.env, session.user.id)) ?? 0
  const result = await updateCancellation(
    c.env,
    c.req.param('uuid'),
    parsed.data,
    actorId,
  )

  if ('error' in result) {
    const code = result.error ?? 'NOT_FOUND'
    return errorResponse(
      c,
      code === 'NOT_FOUND' ? 404 : 409,
      code,
      'cancellations.updateFailed',
      errorMessages[code] ?? 'Pembatalan tidak dapat dikemas kini.',
    )
  }

  return ok(c, result)
})
