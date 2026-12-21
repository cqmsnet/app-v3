import { Hono } from 'hono'
import { z } from 'zod'
import { errorResponse } from '../lib/errors'
import { ok } from '../lib/response'
import { uuidSchema } from '../lib/schemas'
import { createSchema, updateSchema } from './lessons'
import {
  createLesson,
  getLessonDetail,
  getLessonPrefill,
  updateLesson,
} from '../services/lessons'
import {
  getScoreLinkContext,
  listScoreLinkPreviousLessons,
  resolveScoreLink,
  touchScoreLink,
} from '../services/teacherScoreLinks'
import type { AppEnv } from '../types'

const prefillQuerySchema = z.object({
  classUuid: uuidSchema,
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
})

const previousQuerySchema = z.object({
  classUuid: uuidSchema,
  beforeDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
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
  NOT_FOUND: 'Pelajaran tidak ditemui.',
  FORBIDDEN: 'Kelas ini bukan di bawah anda.',
  CORRECTION_MONTH_CLOSED:
    'Pembetulan hanya dibenarkan untuk bulan semasa. Sila hubungi penyelia atau pentadbir.',
}

function todayInMalaysia() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kuala_Lumpur',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

function linkInvalid(c: Parameters<typeof errorResponse>[0]) {
  return errorResponse(
    c,
    404,
    'SCORE_LINK_INVALID',
    'teacherScore.linkInvalid',
    'Pautan skor tidak sah atau telah tamat tempoh.',
  )
}

export const teacherScoreRoutes = new Hono<AppEnv>()

teacherScoreRoutes.get('/public/teacher-score/:token', async (c) => {
  const link = await resolveScoreLink(c.env, c.req.param('token'))
  if (!link) return linkInvalid(c)

  return ok(c, await getScoreLinkContext(c.env, link))
})

teacherScoreRoutes.get('/public/teacher-score/:token/prefill', async (c) => {
  const link = await resolveScoreLink(c.env, c.req.param('token'))
  if (!link) return linkInvalid(c)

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

  if (result.class.teacherUuid !== link.teacherUuid) {
    return errorResponse(
      c,
      403,
      'FORBIDDEN',
      'errors.forbidden',
      errorMessages.FORBIDDEN ?? 'Kelas ini bukan di bawah anda.',
    )
  }

  if (result.class.status !== 'active') {
    return errorResponse(
      c,
      422,
      'CLASS_NOT_ACTIVE',
      'lessons.prefillFailed',
      errorMessages.CLASS_NOT_ACTIVE ?? 'Kelas tidak aktif.',
    )
  }

  if (result.class.studentStatus !== 'active') {
    return errorResponse(
      c,
      422,
      'STUDENT_INACTIVE',
      'lessons.prefillFailed',
      errorMessages.STUDENT_INACTIVE ?? 'Pelajar tidak aktif.',
    )
  }

  return ok(c, result)
})

teacherScoreRoutes.get(
  '/public/teacher-score/:token/previous-lessons',
  async (c) => {
    const link = await resolveScoreLink(c.env, c.req.param('token'))
    if (!link) return linkInvalid(c)

    const parsed = previousQuerySchema.safeParse(c.req.query())
    if (!parsed.success) {
      return errorResponse(
        c,
        422,
        'VALIDATION_FAILED',
        'errors.validation',
        'Kelas atau tarikh rekod sebelumnya tidak sah.',
      )
    }

    const result = await listScoreLinkPreviousLessons(
      c.env,
      link,
      parsed.data.classUuid,
      parsed.data.beforeDate ?? todayInMalaysia(),
    )
    if ('error' in result) {
      const code = result.error ?? 'CLASS_NOT_FOUND'
      return errorResponse(
        c,
        code === 'CLASS_NOT_FOUND' ? 404 : 403,
        code,
        'lessons.previousFailed',
        errorMessages[code] ?? 'Rekod sebelumnya tidak dapat dimuatkan.',
      )
    }

    return ok(c, result)
  },
)

teacherScoreRoutes.post('/public/teacher-score/:token/lessons', async (c) => {
  const link = await resolveScoreLink(c.env, c.req.param('token'))
  if (!link) return linkInvalid(c)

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

  const result = await createLesson(
    c.env,
    parsed.data,
    link.teacherUserId,
    link.teacherUuid,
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

  await touchScoreLink(c.env, link.linkId)
  return ok(c, result, 201)
})

teacherScoreRoutes.patch(
  '/public/teacher-score/:token/lessons/:uuid',
  async (c) => {
    const link = await resolveScoreLink(c.env, c.req.param('token'))
    if (!link) return linkInvalid(c)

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

    const lessonUuid = c.req.param('uuid')
    const detail = await getLessonDetail(c.env, lessonUuid)
    if (!detail) {
      return errorResponse(
        c,
        404,
        'NOT_FOUND',
        'lessons.notFound',
        errorMessages.NOT_FOUND ?? 'Pelajaran tidak ditemui.',
      )
    }
    if (detail.teacherUuid !== link.teacherUuid) {
      return errorResponse(
        c,
        403,
        'FORBIDDEN',
        'errors.forbidden',
        errorMessages.FORBIDDEN ?? 'Kelas ini bukan di bawah anda.',
      )
    }

    const currentMonth = todayInMalaysia().slice(0, 7)
    if (detail.periodMonth !== currentMonth) {
      return errorResponse(
        c,
        409,
        'CORRECTION_MONTH_CLOSED',
        'lessons.updateFailed',
        errorMessages.CORRECTION_MONTH_CLOSED ??
          'Pembetulan hanya dibenarkan untuk bulan semasa.',
      )
    }

    if (detail.classStatus !== 'active') {
      return errorResponse(
        c,
        409,
        'CLASS_NOT_ACTIVE',
        'lessons.updateFailed',
        errorMessages.CLASS_NOT_ACTIVE ??
          'Hanya kelas aktif boleh menerima rekod pelajaran.',
      )
    }

    if (detail.studentStatus !== 'active') {
      return errorResponse(
        c,
        409,
        'STUDENT_INACTIVE',
        'lessons.updateFailed',
        errorMessages.STUDENT_INACTIVE ?? 'Pelajar tidak aktif.',
      )
    }

    if (detail.teacherStatus !== 'active') {
      return errorResponse(
        c,
        409,
        'TEACHER_INACTIVE',
        'lessons.updateFailed',
        errorMessages.TEACHER_INACTIVE ?? 'Guru tidak aktif.',
      )
    }

    const result = await updateLesson(
      c.env,
      lessonUuid,
      parsed.data,
      link.teacherUserId,
      link.teacherUuid,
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

    await touchScoreLink(c.env, link.linkId)
    return ok(c, result)
  },
)
