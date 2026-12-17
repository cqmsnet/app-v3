import { Hono } from 'hono'
import { z } from 'zod'
import { errorResponse } from '../lib/errors'
import { ok } from '../lib/response'
import { requireRoles } from '../middleware/auth'
import {
  assignClassSchedule,
  DAYS,
  unassignClassSchedule,
} from '../services/schedules'
import type { AppEnv } from '../types'
import { uuidSchema } from '../lib/schemas'

const assignSchema = z.object({
  teacherUuid: uuidSchema,
  studentUuid: uuidSchema,
  day: z.enum(DAYS),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
})

const errorMessages: Record<string, string> = {
  SLOT_INVALID: 'Slot jadual tidak sah.',
  TEACHER_NOT_FOUND: 'Guru tidak ditemui.',
  TEACHER_INACTIVE: 'Guru tidak aktif.',
  STUDENT_NOT_FOUND: 'Pelajar tidak ditemui.',
  STUDENT_INACTIVE: 'Pelajar tidak aktif.',
  ACTIVE_CLASS_REQUIRED:
    'Pelajar mesti mempunyai kelas aktif dengan guru ini.',
  SLOT_BLOCKED: 'Slot ini disekat oleh guru.',
  TEACHER_SLOT_TAKEN: 'Slot guru ini sudah mempunyai kelas.',
  STUDENT_SLOT_TAKEN: 'Pelajar sudah mempunyai kelas pada masa ini.',
  SLOT_TAKEN: 'Slot ini baru sahaja diambil. Sila muat semula jadual.',
  NOT_FOUND: 'Jadual kelas tidak ditemui.',
}

export const scheduleRoutes = new Hono<AppEnv>()

scheduleRoutes.use('/schedules', requireRoles('operations_admin', 'supervisor'))
scheduleRoutes.use('/schedules/*', requireRoles('operations_admin', 'supervisor'))

scheduleRoutes.post('/schedules', async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = assignSchema.safeParse(body)

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Maklumat jadual kelas tidak lengkap atau tidak sah.',
    )
  }

  const result = await assignClassSchedule(c.env, parsed.data)

  if ('error' in result) {
    const code = result.error ?? 'SLOT_INVALID'
    return errorResponse(
      c,
      code === 'SLOT_INVALID' ? 422 : 409,
      code,
      'schedules.assignFailed',
      errorMessages[code] ?? 'Kelas tidak dapat dijadualkan.',
    )
  }

  return ok(c, result, 201)
})

scheduleRoutes.delete('/schedules/:uuid', async (c) => {
  const result = await unassignClassSchedule(c.env, c.req.param('uuid'))

  if ('error' in result) {
    return errorResponse(
      c,
      404,
      'NOT_FOUND',
      'schedules.notFound',
      'Jadual kelas tidak ditemui.',
    )
  }

  return ok(c, result)
})
