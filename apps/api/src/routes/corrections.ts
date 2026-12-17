import { Hono } from 'hono'
import { z } from 'zod'
import { errorResponse } from '../lib/errors'
import { ok } from '../lib/response'
import { requireRoles } from '../middleware/auth'
import { findInternalUserId } from '../services/auth'
import {
  approveCorrection,
  CORRECTION_STATUSES,
  createCorrection,
  getCorrectionDetail,
  listCorrections,
  rejectCorrection,
} from '../services/corrections'
import type { AppEnv } from '../types'
import { uuidSchema } from '../lib/schemas'

const proposalSchema = z.object({
  timeStart: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
  timeEnd: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
  attended: z.boolean().optional(),
  absentReason: z.string().trim().nullable().optional(),
  credit: z.number().int().min(0).optional(),
  creditHour: z.number().min(0).nullable().optional(),
  moduleName: z.string().trim().nullable().optional(),
  chapter: z.string().trim().nullable().optional(),
  pageFrom: z.number().int().min(0).nullable().optional(),
  pageTo: z.number().int().min(0).nullable().optional(),
  checklist: z.string().nullable().optional(),
  grade: z.enum(['A', 'B', 'C']).nullable().optional(),
  remarks: z.string().trim().nullable().optional(),
})

const listQuerySchema = z.object({
  status: z.enum(CORRECTION_STATUSES).optional(),
  lessonUuid: uuidSchema.optional(),
  teacherUuid: uuidSchema.optional(),
  q: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  perPage: z.coerce.number().int().min(1).max(100).default(30),
})

const createSchema = z.object({
  reason: z.string().trim().min(1),
  proposed: proposalSchema,
})

const decisionSchema = z.object({
  decisionNote: z.string().trim().nullable().optional(),
})

const errorMessages: Record<string, string> = {
  LESSON_NOT_FOUND: 'Pelajaran tidak ditemui.',
  CORRECTION_PENDING: 'Permohonan pembetulan masih menunggu kelulusan.',
  NOT_FOUND: 'Permohonan pembetulan tidak ditemui.',
  NOT_PENDING: 'Permohonan ini sudah diputuskan.',
  INVALID_PROPOSAL: 'Cadangan pembetulan tidak sah.',
}

export const correctionRoutes = new Hono<AppEnv>()

correctionRoutes.use('/corrections', requireRoles('operations_admin', 'supervisor'))
correctionRoutes.use('/corrections/*', requireRoles('operations_admin', 'supervisor'))
correctionRoutes.use('/lessons/:uuid/corrections', requireRoles('operations_admin', 'supervisor'))

correctionRoutes.get('/corrections', async (c) => {
  const parsed = listQuerySchema.safeParse(c.req.query())

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Penapis pembetulan tidak sah.',
    )
  }

  return ok(c, await listCorrections(c.env, parsed.data))
})

correctionRoutes.get('/corrections/:uuid', async (c) => {
  const detail = await getCorrectionDetail(c.env, c.req.param('uuid'))

  if (!detail) {
    return errorResponse(
      c,
      404,
      'NOT_FOUND',
      'corrections.notFound',
      'Permohonan pembetulan tidak ditemui.',
    )
  }

  return ok(c, detail)
})

correctionRoutes.post('/lessons/:uuid/corrections', async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = createSchema.safeParse(body)

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Permohonan pembetulan memerlukan sebab dan cadangan yang sah.',
    )
  }

  const session = c.get('session')!
  const actorId = (await findInternalUserId(c.env, session.user.id)) ?? 0
  const result = await createCorrection(
    c.env,
    c.req.param('uuid'),
    parsed.data,
    actorId,
  )

  if ('error' in result) {
    const code = result.error ?? 'LESSON_NOT_FOUND'
    return errorResponse(
      c,
      code === 'LESSON_NOT_FOUND' ? 404 : 409,
      code,
      'corrections.createFailed',
      errorMessages[code] ?? 'Permohonan pembetulan tidak dapat dicipta.',
    )
  }

  return ok(c, result, 201)
})

correctionRoutes.post('/corrections/:uuid/approve', async (c) => {
  const body = await c.req.json().catch(() => ({}))
  const parsed = decisionSchema.safeParse(body ?? {})

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Nota keputusan tidak sah.',
    )
  }

  const session = c.get('session')!
  const actorId = (await findInternalUserId(c.env, session.user.id)) ?? 0
  const result = await approveCorrection(
    c.env,
    c.req.param('uuid'),
    actorId,
    parsed.data.decisionNote,
  )

  if ('error' in result) {
    const code = result.error ?? 'NOT_FOUND'
    return errorResponse(
      c,
      code === 'NOT_FOUND' ? 404 : 409,
      code,
      'corrections.approveFailed',
      errorMessages[code] ?? 'Permohonan tidak dapat diluluskan.',
    )
  }

  return ok(c, result)
})

correctionRoutes.post('/corrections/:uuid/reject', async (c) => {
  const body = await c.req.json().catch(() => ({}))
  const parsed = decisionSchema.safeParse(body ?? {})

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Nota keputusan tidak sah.',
    )
  }

  const session = c.get('session')!
  const actorId = (await findInternalUserId(c.env, session.user.id)) ?? 0
  const result = await rejectCorrection(
    c.env,
    c.req.param('uuid'),
    actorId,
    parsed.data.decisionNote,
  )

  if ('error' in result) {
    const code = result.error ?? 'NOT_FOUND'
    return errorResponse(
      c,
      code === 'NOT_FOUND' ? 404 : 409,
      code,
      'corrections.rejectFailed',
      errorMessages[code] ?? 'Permohonan tidak dapat ditolak.',
    )
  }

  return ok(c, result)
})
