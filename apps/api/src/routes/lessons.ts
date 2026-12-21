import { Hono } from 'hono'
import { z } from 'zod'
import { errorResponse } from '../lib/errors'
import { ok } from '../lib/response'
import { requireRoles } from '../middleware/auth'
import { findInternalUserId } from '../services/auth'
import {
  createLesson,
  getLessonClassOptions,
  getLessonDetail,
  getLessonPrefill,
  getTodayClasses,
  LESSON_GRADES,
  listLessons,
  updateLesson,
} from '../services/lessons'
import type { AppEnv } from '../types'
import { uuidSchema } from '../lib/schemas'

const todayQuerySchema = z.object({
  q: z.string().optional(),
  teacherUuid: uuidSchema.optional(),
})

const prefillQuerySchema = z.object({
  classUuid: uuidSchema,
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
})

const listQuerySchema = z.object({
  q: z.string().optional(),
  studentUuid: uuidSchema.optional(),
  teacherUuid: uuidSchema.optional(),
  classUuid: uuidSchema.optional(),
  month: z.string().regex(/^\d{4}-\d{2}$/).optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  grade: z.enum(LESSON_GRADES).optional(),
  attended: z.enum(['true', 'false']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  perPage: z.coerce.number().int().min(1).max(100).default(30),
})

const timeSchema = z.string().regex(/^\d{2}:\d{2}$/).nullable().optional()

export const createSchema = z.object({
  classUuid: uuidSchema,
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  timeStart: timeSchema,
  timeEnd: timeSchema,
  attended: z.boolean().optional(),
  absentReason: z.string().trim().nullable().optional(),
  credit: z.number().int().min(0),
  creditHour: z.number().min(0).nullable().optional(),
  moduleName: z.string().trim().nullable().optional(),
  chapter: z.string().trim().nullable().optional(),
  pageFrom: z.number().int().min(0).nullable().optional(),
  pageTo: z.number().int().min(0).nullable().optional(),
  checklist: z.string().nullable().optional(),
  grade: z.enum(LESSON_GRADES).nullable().optional(),
  remarks: z.string().trim().nullable().optional(),
})

export const updateSchema = z.object({
  timeStart: timeSchema,
  timeEnd: timeSchema,
  attended: z.boolean().optional(),
  absentReason: z.string().trim().nullable().optional(),
  credit: z.number().int().min(0).optional(),
  creditHour: z.number().min(0).nullable().optional(),
  moduleName: z.string().trim().nullable().optional(),
  chapter: z.string().trim().nullable().optional(),
  pageFrom: z.number().int().min(0).nullable().optional(),
  pageTo: z.number().int().min(0).nullable().optional(),
  checklist: z.string().nullable().optional(),
  grade: z.enum(LESSON_GRADES).nullable().optional(),
  remarks: z.string().trim().nullable().optional(),
  correctionReason: z.string().trim().min(1),
})

const errorMessages: Record<string, string> = {
  INVALID_DATE: 'Tarikh pelajaran tidak sah.',
  FUTURE_DATE: 'Tarikh pelajaran tidak boleh pada masa hadapan.',
  INVALID_TIME: 'Masa mula dan tamat pelajaran tidak sah.',
  INVALID_PAGE_RANGE: 'Julat muka surat tidak sah.',
  CLASS_NOT_FOUND: 'Kelas tidak ditemui.',
  CLASS_NOT_ACTIVE: 'Hanya kelas aktif boleh menerima rekod pelajaran.',
  STUDENT_INACTIVE: 'Pelajar tidak aktif.',
  TEACHER_INACTIVE: 'Guru tidak aktif.',
  LESSON_EXISTS: 'Pelajaran untuk kelas dan tarikh ini sudah wujud.',
  LESSON_MONTH_CLOSED:
    'Skor pelajaran hanya boleh direkod untuk bulan semasa. Sila hubungi penyelia atau pentadbir.',
  CORRECTION_MONTH_CLOSED:
    'Pembetulan hanya dibenarkan untuk bulan semasa. Sila hubungi penyelia atau pentadbir.',
  NOT_FOUND: 'Pelajaran tidak ditemui.',
  FORBIDDEN: 'Kelas ini bukan di bawah anda.',
}

export const lessonRoutes = new Hono<AppEnv>()

lessonRoutes.use(
  '/lessons',
  requireRoles('operations_admin', 'supervisor', 'teacher'),
)
lessonRoutes.use(
  '/lessons/*',
  requireRoles('operations_admin', 'supervisor', 'teacher'),
)

lessonRoutes.get('/lessons/class-options', async (c) => {
  const session = c.get('session')!
  const isTeacherScoped = c.get('viewMode') === 'teacher'
  if (isTeacherScoped && !session.teacherUuid) {
    return errorResponse(
      c,
      403,
      'FORBIDDEN',
      'errors.forbidden',
      'Profil guru tidak ditemui.',
    )
  }
  const teacherUuid = isTeacherScoped
    ? (session.teacherUuid ?? undefined)
    : undefined
  return ok(c, await getLessonClassOptions(c.env, teacherUuid))
})

lessonRoutes.get('/lessons/prefill', async (c) => {
  const parsed = prefillQuerySchema.safeParse(c.req.query())

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Kelas atau tarikh prefill tidak sah.',
    )
  }

  const result = await getLessonPrefill(
    c.env,
    parsed.data.classUuid,
    parsed.data.date,
  )

  if ('error' in result) {
    const code = result.error ?? 'INVALID_DATE'
    return errorResponse(
      c,
      code === 'CLASS_NOT_FOUND' ? 404 : 422,
      code,
      'lessons.prefillFailed',
      errorMessages[code] ?? 'Prefill pelajaran tidak dapat dimuatkan.',
    )
  }

  const session = c.get('session')!
  if (
    c.get('viewMode') === 'teacher' &&
    (!session.teacherUuid ||
      result.class.teacherUuid !== session.teacherUuid)
  ) {
    return errorResponse(
      c,
      403,
      'FORBIDDEN',
      'errors.forbidden',
      errorMessages.FORBIDDEN ?? 'Kelas ini bukan di bawah anda.',
    )
  }

  return ok(c, result)
})

lessonRoutes.get('/lessons/today', async (c) => {
  const parsed = todayQuerySchema.safeParse(c.req.query())

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Penapis kelas hari ini tidak sah.',
    )
  }

  const session = c.get('session')!
  const filters = { ...parsed.data }
  if (c.get('viewMode') === 'teacher') {
    if (!session.teacherUuid) {
      return errorResponse(
        c,
        403,
        'FORBIDDEN',
        'errors.forbidden',
        'Profil guru tidak ditemui.',
      )
    }
    filters.teacherUuid = session.teacherUuid
  }
  return ok(c, await getTodayClasses(c.env, filters))
})

lessonRoutes.get('/lessons', async (c) => {
  const parsed = listQuerySchema.safeParse(c.req.query())

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Penapis pelajaran tidak sah.',
    )
  }

  const session = c.get('session')!
  const filters = { ...parsed.data }
  if (c.get('viewMode') === 'teacher') {
    if (!session.teacherUuid) {
      return errorResponse(
        c,
        403,
        'FORBIDDEN',
        'errors.forbidden',
        'Profil guru tidak ditemui.',
      )
    }
    filters.teacherUuid = session.teacherUuid
  }
  return ok(c, await listLessons(c.env, filters))
})

lessonRoutes.get('/lessons/:uuid', async (c) => {
  const session = c.get('session')!
  const detail = await getLessonDetail(c.env, c.req.param('uuid'))

  if (!detail) {
    return errorResponse(
      c,
      404,
      'NOT_FOUND',
      'lessons.notFound',
      'Pelajaran tidak ditemui.',
    )
  }

  if (
    c.get('viewMode') === 'teacher' &&
    detail.teacherUuid !== session.teacherUuid
  ) {
    return errorResponse(
      c,
      403,
      'FORBIDDEN',
      'errors.forbidden',
      'Pelajaran ini bukan di bawah anda.',
    )
  }

  return ok(c, detail)
})

lessonRoutes.post('/lessons', async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = createSchema.safeParse(body)

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Maklumat pelajaran tidak lengkap atau tidak sah.',
    )
  }

  const session = c.get('session')!
  const isTeacherScoped = c.get('viewMode') === 'teacher'
  if (isTeacherScoped && !session.teacherUuid) {
    return errorResponse(
      c,
      403,
      'FORBIDDEN',
      'errors.forbidden',
      'Profil guru tidak ditemui.',
    )
  }
  const actorId = (await findInternalUserId(c.env, session.user.id)) ?? 0
  const result = await createLesson(
    c.env,
    parsed.data,
    actorId,
    isTeacherScoped ? (session.teacherUuid ?? undefined) : undefined,
  )

  if ('error' in result) {
    const code = result.error ?? 'INVALID_DATE'
    const status =
      code === 'FORBIDDEN' ? 403 : code === 'CLASS_NOT_FOUND' ? 404 : 409
    return errorResponse(
      c,
      status,
      code,
      'lessons.createFailed',
      errorMessages[code] ?? 'Pelajaran tidak dapat dicipta.',
    )
  }

  return ok(c, result, 201)
})

lessonRoutes.patch('/lessons/:uuid', async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = updateSchema.safeParse(body)

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Pembetulan pelajaran memerlukan sebab dan maklumat yang sah.',
    )
  }

  const session = c.get('session')!
  const isTeacherScoped = c.get('viewMode') === 'teacher'
  if (isTeacherScoped && !session.teacherUuid) {
    return errorResponse(
      c,
      403,
      'FORBIDDEN',
      'errors.forbidden',
      'Profil guru tidak ditemui.',
    )
  }
  const actorId = (await findInternalUserId(c.env, session.user.id)) ?? 0
  const result = await updateLesson(
    c.env,
    c.req.param('uuid'),
    parsed.data,
    actorId,
    isTeacherScoped ? (session.teacherUuid ?? undefined) : undefined,
  )

  if ('error' in result) {
    const code = result.error ?? 'NOT_FOUND'
    const status =
      code === 'FORBIDDEN' ? 403 : code === 'NOT_FOUND' ? 404 : 409
    return errorResponse(
      c,
      status,
      code,
      'lessons.updateFailed',
      errorMessages[code] ?? 'Pelajaran tidak dapat dikemas kini.',
    )
  }

  return ok(c, result)
})
