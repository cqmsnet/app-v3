import { Hono } from 'hono'
import { z } from 'zod'
import { errorResponse } from '../lib/errors'
import { ok } from '../lib/response'
import { requireAuth, requireRoles } from '../middleware/auth'
import { findInternalUserId } from '../services/auth'
import {
  CLASS_STATUSES,
  createClass,
  endClass,
  getClassDetail,
  getClassOptions,
  listClasses,
  transferClass,
} from '../services/classes'
import type { AppEnv } from '../types'
import { uuidSchema } from '../lib/schemas'

const listQuerySchema = z.object({
  q: z.string().optional(),
  status: z.enum(CLASS_STATUSES).optional(),
  teacherUuid: uuidSchema.optional(),
  studentUuid: uuidSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  perPage: z.coerce.number().int().min(1).max(100).default(30),
})

const createSchema = z.object({
  studentUuid: uuidSchema,
  teacherUuid: uuidSchema,
  moduleId: z.number().int().nullable().optional(),
  startedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  remarks: z.string().trim().nullable().optional(),
})

const transferSchema = z.object({
  teacherUuid: uuidSchema,
  moduleId: z.number().int().nullable().optional(),
  startedAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  remarks: z.string().trim().nullable().optional(),
})

const endSchema = z.object({
  reason: z.string().trim().min(1),
  endedAt: z.string().trim().optional(),
})

export const classRoutes = new Hono<AppEnv>()

classRoutes.use('*', requireAuth)
classRoutes.use('*', requireRoles('operations_admin'))

classRoutes.get('/classes/options', async (c) => {
  return ok(c, await getClassOptions(c.env))
})

classRoutes.get('/classes', async (c) => {
  const parsed = listQuerySchema.safeParse(c.req.query())

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Penapis kelas tidak sah.',
    )
  }

  return ok(c, await listClasses(c.env, parsed.data))
})

classRoutes.get('/classes/:uuid', async (c) => {
  const detail = await getClassDetail(c.env, c.req.param('uuid'))

  if (!detail) {
    return errorResponse(
      c,
      404,
      'NOT_FOUND',
      'classes.notFound',
      'Kelas tidak ditemui.',
    )
  }

  return ok(c, detail)
})

classRoutes.post('/classes', async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = createSchema.safeParse(body)

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Maklumat kelas tidak lengkap atau tidak sah.',
    )
  }

  const session = c.get('session')!
  const actorId = (await findInternalUserId(c.env, session.user.id)) ?? 0
  const result = await createClass(c.env, parsed.data, actorId)

  if ('error' in result) {
    const messages: Record<string, string> = {
      STUDENT_NOT_FOUND: 'Pelajar tidak ditemui.',
      TEACHER_NOT_FOUND: 'Guru tidak ditemui.',
      TEACHER_INACTIVE: 'Guru tidak aktif.',
      ACTIVE_CLASS_EXISTS: 'Pelajar sudah mempunyai kelas aktif. Gunakan pindah kelas.',
    }
    const code = result.error ?? 'CLASS_CREATE_FAILED'
    return errorResponse(
      c,
      409,
      code,
      'classes.createFailed',
      messages[code] ?? 'Kelas tidak dapat dicipta.',
    )
  }

  return ok(c, result, 201)
})

classRoutes.post('/classes/:uuid/transfer', async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = transferSchema.safeParse(body)

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Maklumat pindah kelas tidak sah.',
    )
  }

  const session = c.get('session')!
  const actorId = (await findInternalUserId(c.env, session.user.id)) ?? 0
  const result = await transferClass(
    c.env,
    c.req.param('uuid'),
    parsed.data,
    actorId,
  )

  if ('error' in result) {
    const messages: Record<string, string> = {
      NOT_FOUND: 'Kelas tidak ditemui.',
      CLASS_NOT_ACTIVE: 'Hanya kelas aktif boleh dipindahkan.',
      TEACHER_NOT_FOUND: 'Guru tidak ditemui.',
      TEACHER_INACTIVE: 'Guru tidak aktif.',
      SAME_TEACHER: 'Guru baru mesti berbeza daripada guru semasa.',
    }
    const code = result.error ?? 'CLASS_TRANSFER_FAILED'
    return errorResponse(
      c,
      409,
      code,
      'classes.transferFailed',
      messages[code] ?? 'Kelas tidak dapat dipindahkan.',
    )
  }

  return ok(c, result, 201)
})

classRoutes.post('/classes/:uuid/end', async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = endSchema.safeParse(body)

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Sebab menamatkan kelas diperlukan.',
    )
  }

  const result = await endClass(c.env, c.req.param('uuid'), parsed.data)

  if ('error' in result) {
    const messages: Record<string, string> = {
      NOT_FOUND: 'Kelas tidak ditemui.',
      CLASS_NOT_ACTIVE: 'Hanya kelas aktif boleh ditamatkan.',
    }
    const code = result.error ?? 'CLASS_END_FAILED'
    return errorResponse(
      c,
      409,
      code,
      'classes.endFailed',
      messages[code] ?? 'Kelas tidak dapat ditamatkan.',
    )
  }

  return ok(c, result)
})
