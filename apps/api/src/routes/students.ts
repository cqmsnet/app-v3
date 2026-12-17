import { Hono } from 'hono'
import { z } from 'zod'
import { errorResponse } from '../lib/errors'
import { ok } from '../lib/response'
import { requireRoles } from '../middleware/auth'
import { findInternalUserId } from '../services/auth'
import {
  createStudent,
  getStudentDetail,
  getStudentOptions,
  listStudents,
  setStudentStatus,
  STUDENT_MODES,
  STUDENT_STATUSES,
  updateStudent,
  type StudentInput,
} from '../services/students'
import type { AppEnv } from '../types'
import { uuidSchema } from '../lib/schemas'

const listQuerySchema = z.object({
  q: z.string().optional(),
  status: z.enum(STUDENT_STATUSES).optional(),
  mode: z.enum(STUDENT_MODES).optional(),
  teacherUuid: uuidSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  perPage: z.coerce.number().int().min(1).max(100).default(30),
})

const studentInputSchema = z.object({
  name: z.string().trim().min(2),
  email: z
    .union([z.string().trim().email(), z.literal(''), z.null()])
    .optional(),
  phone: z.string().trim().min(5),
  intake: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  mode: z.enum(STUDENT_MODES).optional(),
  teacherUuid: uuidSchema.nullable().optional(),
  currentPackageCode: z.string().trim().nullable().optional(),
  defaultPackageCode: z.string().trim().nullable().optional(),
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
  joinReason: z.string().trim().nullable().optional(),
  goal: z.string().trim().nullable().optional(),
  prevExperience: z.string().trim().nullable().optional(),
  tag: z.string().trim().nullable().optional(),
})

const statusSchema = z.object({
  status: z.enum(STUDENT_STATUSES),
  reason: z.string().trim().nullable().optional(),
  effectiveDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
})

export const studentRoutes = new Hono<AppEnv>()

studentRoutes.use('/students', requireRoles('operations_admin', 'supervisor', 'teacher'))
studentRoutes.use('/students/*', requireRoles('operations_admin', 'supervisor', 'teacher'))

studentRoutes.get('/students/options', async (c) => {
  if (c.get('viewMode') === 'teacher') {
    return errorResponse(
      c,
      403,
      'FORBIDDEN',
      'errors.forbidden',
      'Mod Guru hanya membenarkan paparan pelajar sendiri.',
    )
  }
  return ok(c, await getStudentOptions(c.env))
})

studentRoutes.get('/students', async (c) => {
  const parsed = listQuerySchema.safeParse(c.req.query())

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Penapis pelajar tidak sah.',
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

  return ok(c, await listStudents(c.env, filters))
})

studentRoutes.get('/students/:uuid', async (c) => {
  const session = c.get('session')!
  const actorId = (await findInternalUserId(c.env, session.user.id)) ?? 0
  const detail = await getStudentDetail(c.env, c.req.param('uuid'), actorId)
  const canViewFinance =
    session.roles.includes('super_admin') ||
    session.roles.includes('operations_admin')

  if (!detail) {
    return errorResponse(
      c,
      404,
      'NOT_FOUND',
      'students.notFound',
      'Pelajar tidak ditemui.',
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
      'Pelajar ini bukan di bawah bimbingan anda.',
    )
  }

  return ok(
    c,
    canViewFinance ? detail : { ...detail, invoices: [] },
  )
})

studentRoutes.post('/students', async (c) => {
  if (c.get('viewMode') === 'teacher') {
    return errorResponse(c, 403, 'FORBIDDEN', 'errors.forbidden', 'Mod Guru hanya membenarkan paparan sahaja.')
  }
  const body = await c.req.json().catch(() => null)
  const parsed = studentInputSchema.safeParse(body)

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Maklumat pelajar tidak lengkap atau tidak sah.',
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
  const result = await createStudent(
    c.env,
    parsed.data as StudentInput,
    actorId,
  )

  if ('error' in result) {
    return errorResponse(
      c,
      409,
      result.error ?? 'STUDENT_CREATE_FAILED',
      'students.duplicate',
      result.error === 'EMAIL_EXISTS'
        ? 'E-mel sudah digunakan.'
        : 'Pelajar tidak dapat didaftarkan.',
    )
  }

  return ok(c, result, 201)
})

studentRoutes.patch('/students/:uuid', async (c) => {
  if (c.get('viewMode') === 'teacher') {
    return errorResponse(c, 403, 'FORBIDDEN', 'errors.forbidden', 'Mod Guru hanya membenarkan paparan sahaja.')
  }
  const body = await c.req.json().catch(() => null)
  const parsed = studentInputSchema.partial().safeParse(body)

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Maklumat pelajar tidak sah.',
    )
  }

  const session = c.get('session')!
  const actorId = (await findInternalUserId(c.env, session.user.id)) ?? 0
  const result = await updateStudent(
    c.env,
    c.req.param('uuid'),
    parsed.data as Partial<StudentInput>,
    actorId,
  )

  if ('error' in result) {
    return errorResponse(
      c,
      404,
      'NOT_FOUND',
      'students.notFound',
      'Pelajar tidak ditemui.',
    )
  }

  return ok(c, result)
})

studentRoutes.patch('/students/:uuid/status', async (c) => {
  if (c.get('viewMode') === 'teacher') {
    return errorResponse(c, 403, 'FORBIDDEN', 'errors.forbidden', 'Mod Guru hanya membenarkan paparan sahaja.')
  }
  const body = await c.req.json().catch(() => null)
  const parsed = statusSchema.safeParse(body)

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Status pelajar tidak sah.',
    )
  }

  const result = await setStudentStatus(
    c.env,
    c.req.param('uuid'),
    parsed.data.status,
    parsed.data.reason,
    parsed.data.effectiveDate,
  )

  if ('error' in result) {
    return errorResponse(
      c,
      404,
      'NOT_FOUND',
      'students.notFound',
      'Pelajar tidak ditemui.',
    )
  }

  return ok(c, result)
})
