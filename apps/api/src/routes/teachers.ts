import { Hono } from 'hono'
import { z } from 'zod'
import { errorResponse } from '../lib/errors'
import { ok } from '../lib/response'
import { requireRoles } from '../middleware/auth'
import { findInternalUserId } from '../services/auth'
import {
  addTeacherTerm,
  createTeacher,
  createTeacherInvite,
  DAYS,
  getTeacherDetail,
  listTeachers,
  setTeacherStatus,
  TEACHER_STATUSES,
  TEACHER_TERMS,
  TEACHER_TYPES,
  updateTeacher,
  updateTeacherSlot,
  type TeacherInput,
} from '../services/teachers'
import {
  createTeacherScoreLink,
  getTeacherScoreLinkStatus,
  revokeTeacherScoreLink,
} from '../services/teacherScoreLinks'
import type { AppEnv } from '../types'

const listQuerySchema = z.object({
  q: z.string().optional(),
  status: z.enum(TEACHER_STATUSES).optional(),
  type: z.enum(TEACHER_TYPES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  perPage: z.coerce.number().int().min(1).max(100).default(30),
})

const teacherInputSchema = z.object({
  name: z.string().trim().min(2),
  email: z
    .union([z.string().trim().email(), z.literal(''), z.null()])
    .optional(),
  phone: z.string().trim().min(5),
  code: z.string().trim().min(1),
  type: z.enum(TEACHER_TYPES),
  status: z.enum(TEACHER_STATUSES),
  joinedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  legacyPayGrade: z.string().trim().nullable().optional(),
  occupation: z.string().trim().nullable().optional(),
  address: z.string().trim().nullable().optional(),
  state: z.string().trim().nullable().optional(),
  country: z.string().trim().nullable().optional(),
  dob: z.string().trim().nullable().optional(),
  gender: z.enum(['male', 'female']).nullable().optional(),
  maritalStatus: z
    .enum(['single', 'married', 'divorced', 'widowed'])
    .nullable()
    .optional(),
  bankNo: z.string().trim().nullable().optional(),
  bankName: z.string().trim().nullable().optional(),
  teacherGrade: z.string().trim().nullable().optional(),
  teacherEducation: z.string().trim().nullable().optional(),
  teacherDescription: z.string().trim().nullable().optional(),
  terma: z.enum(TEACHER_TERMS),
  startMonth: z.string().regex(/^\d{4}-\d{2}$/),
  probationMonth: z.number().int().min(1).max(5).nullable().optional(),
})

const statusSchema = z.object({
  status: z.enum(TEACHER_STATUSES),
})

const termSchema = z.object({
  terma: z.enum(TEACHER_TERMS),
  startMonth: z.string().regex(/^\d{4}-\d{2}$/),
  probationMonth: z.number().int().min(1).max(5).nullable().optional(),
})

const slotSchema = z.object({
  status: z.enum(['available', 'blocked']),
})

export const teacherRoutes = new Hono<AppEnv>()

teacherRoutes.use('/teachers', requireRoles('operations_admin', 'supervisor'))
teacherRoutes.use('/teachers/*', requireRoles('operations_admin', 'supervisor'))

teacherRoutes.get('/teachers', async (c) => {
  const parsed = listQuerySchema.safeParse(c.req.query())

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Penapis guru tidak sah.',
    )
  }

  const result = await listTeachers(c.env, parsed.data)
  return ok(c, result)
})

teacherRoutes.get('/teachers/:uuid', async (c) => {
  const detail = await getTeacherDetail(c.env, c.req.param('uuid'))

  if (!detail) {
    return errorResponse(
      c,
      404,
      'NOT_FOUND',
      'teachers.notFound',
      'Guru tidak ditemui.',
    )
  }

  return ok(c, detail)
})

teacherRoutes.post('/teachers', async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = teacherInputSchema.safeParse(body)

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Maklumat guru tidak lengkap atau tidak sah.',
      Object.fromEntries(
        parsed.error.issues.map((issue) => [
          issue.path.join('.'),
          issue.message,
        ]),
      ),
    )
  }

  const session = c.get('session')!
  const actorId = (await findInternalUserId(c.env, session.user.id)) ?? 0
  const result = await createTeacher(
    c.env,
    parsed.data as TeacherInput,
    actorId,
  )

  if ('error' in result) {
    const messages: Record<string, string> = {
      CODE_EXISTS: 'Kod guru sudah digunakan.',
      PHONE_EXISTS: 'Nombor telefon sudah digunakan.',
      EMAIL_EXISTS: 'E-mel sudah digunakan.',
    }
    const errorCode = result.error ?? 'UNKNOWN'
    return errorResponse(
      c,
      409,
      errorCode,
      'teachers.duplicate',
      messages[errorCode] ?? 'Guru tidak dapat didaftarkan.',
    )
  }

  return ok(c, result, 201)
})

teacherRoutes.patch('/teachers/:uuid', async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = teacherInputSchema.partial().safeParse(body)

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Maklumat guru tidak sah.',
    )
  }

  const session = c.get('session')!
  const actorId = (await findInternalUserId(c.env, session.user.id)) ?? 0
  const result = await updateTeacher(
    c.env,
    c.req.param('uuid'),
    parsed.data as Partial<TeacherInput>,
    actorId,
    session.roles.includes('super_admin'),
  )

  if ('error' in result) {
    if (result.error === 'NOT_FOUND') {
      return errorResponse(
        c,
        404,
        'NOT_FOUND',
        'teachers.notFound',
        'Guru tidak ditemui.',
      )
    }

    if (result.error === 'CODE_FORBIDDEN') {
      return errorResponse(
        c,
        403,
        'CODE_FORBIDDEN',
        'teachers.codeForbidden',
        'Hanya Super Admin boleh mengubah kod guru.',
      )
    }
  }

  return ok(c, result)
})

teacherRoutes.patch('/teachers/:uuid/status', async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = statusSchema.safeParse(body)

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Status guru tidak sah.',
    )
  }

  const result = await setTeacherStatus(
    c.env,
    c.req.param('uuid'),
    parsed.data.status,
  )

  if ('error' in result) {
    return errorResponse(
      c,
      404,
      'NOT_FOUND',
      'teachers.notFound',
      'Guru tidak ditemui.',
    )
  }

  return ok(c, result)
})

teacherRoutes.get('/teachers/:uuid/terms', async (c) => {
  const detail = await getTeacherDetail(c.env, c.req.param('uuid'))

  if (!detail) {
    return errorResponse(
      c,
      404,
      'NOT_FOUND',
      'teachers.notFound',
      'Guru tidak ditemui.',
    )
  }

  return ok(c, detail.terms)
})

teacherRoutes.post('/teachers/:uuid/terms', async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = termSchema.safeParse(body)

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Terma gaji tidak sah.',
    )
  }

  const session = c.get('session')!
  const actorId = (await findInternalUserId(c.env, session.user.id)) ?? 0
  const result = await addTeacherTerm(
    c.env,
    c.req.param('uuid'),
    parsed.data,
    actorId,
  )

  if ('error' in result) {
    return errorResponse(
      c,
      404,
      'NOT_FOUND',
      'teachers.notFound',
      'Guru tidak ditemui.',
    )
  }

  return ok(c, result, 201)
})

teacherRoutes.get('/teachers/:uuid/schedule', async (c) => {
  const detail = await getTeacherDetail(c.env, c.req.param('uuid'))

  if (!detail) {
    return errorResponse(
      c,
      404,
      'NOT_FOUND',
      'teachers.notFound',
      'Guru tidak ditemui.',
    )
  }

  return ok(c, detail.schedule)
})

teacherRoutes.put('/teachers/:uuid/schedule/:day/:startTime', async (c) => {
  const day = c.req.param('day')
  const startTime = c.req.param('startTime')
  const body = await c.req.json().catch(() => null)
  const parsed = slotSchema.safeParse(body)

  if (!DAYS.includes(day as never) || !/^\d{2}:\d{2}$/.test(startTime)) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Slot jadual tidak sah.',
    )
  }

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Status slot tidak sah.',
    )
  }

  const result = await updateTeacherSlot(
    c.env,
    c.req.param('uuid'),
    day as (typeof DAYS)[number],
    startTime,
    parsed.data.status,
  )

  if ('error' in result) {
    return errorResponse(
      c,
      404,
      'NOT_FOUND',
      'teachers.notFound',
      'Guru tidak ditemui.',
    )
  }

  return ok(c, result)
})

teacherRoutes.post('/teachers/:uuid/invite', async (c) => {
  const session = c.get('session')!
  const actorId = (await findInternalUserId(c.env, session.user.id)) ?? 0
  const result = await createTeacherInvite(
    c.env,
    c.req.param('uuid'),
    actorId,
  )

  if ('error' in result) {
    if (result.error === 'EMAIL_REQUIRED') {
      return errorResponse(
        c,
        422,
        'EMAIL_REQUIRED',
        'teachers.emailRequired',
        'Tambah e-mel guru sebelum menghantar jemputan.',
      )
    }

    return errorResponse(
      c,
      404,
      'NOT_FOUND',
      'teachers.notFound',
      'Guru tidak ditemui.',
    )
  }

  return ok(
    c,
    {
      ...result,
      url: `${c.env.APP_ORIGIN}${result.url}`,
    },
    201,
  )
})

teacherRoutes.get('/teachers/:uuid/score-link', async (c) => {
  const status = await getTeacherScoreLinkStatus(c.env, c.req.param('uuid'))

  if (!status) {
    return errorResponse(
      c,
      404,
      'NOT_FOUND',
      'teachers.notFound',
      'Guru tidak ditemui.',
    )
  }

  return ok(c, status)
})

teacherRoutes.post('/teachers/:uuid/score-link', async (c) => {
  const session = c.get('session')!
  const actorId = (await findInternalUserId(c.env, session.user.id)) ?? 0
  const result = await createTeacherScoreLink(
    c.env,
    c.req.param('uuid'),
    actorId,
  )

  if ('error' in result) {
    if (result.error === 'TEACHER_INACTIVE') {
      return errorResponse(
        c,
        409,
        'TEACHER_INACTIVE',
        'teachers.inactive',
        'Hanya guru aktif boleh diberi pautan skor.',
      )
    }

    return errorResponse(
      c,
      404,
      'NOT_FOUND',
      'teachers.notFound',
      'Guru tidak ditemui.',
    )
  }

  return ok(
    c,
    {
      expiresAt: result.expiresAt,
      url: `${c.env.APP_ORIGIN}${result.url}`,
    },
    201,
  )
})

teacherRoutes.delete('/teachers/:uuid/score-link', async (c) => {
  const result = await revokeTeacherScoreLink(c.env, c.req.param('uuid'))

  if ('error' in result) {
    return errorResponse(
      c,
      404,
      'NOT_FOUND',
      'teachers.notFound',
      'Guru tidak ditemui.',
    )
  }

  return ok(c, result)
})
