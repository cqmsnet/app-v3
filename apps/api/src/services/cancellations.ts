import { and, desc, eq, gte, like, lte, or, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/sqlite-core'
import {
  classCancellations,
  classes,
  createDb,
  lessons,
  students,
  teachers,
  users,
} from '@cqms/db'
import type { Env } from '../types'
import { queueCancellationNotification } from './notifications'
import { modelUuid } from '@cqms/shared'

export const CANCELLATION_STATUSES = [
  'pending',
  'rescheduled',
  'closed',
] as const
export const CANCELED_BY = ['student', 'teacher', 'centre'] as const

export type CancellationStatus = (typeof CANCELLATION_STATUSES)[number]
export type CanceledBy = (typeof CANCELED_BY)[number]

export interface CancellationListFilters {
  q?: string
  classUuid?: string
  studentUuid?: string
  teacherUuid?: string
  status?: string
  month?: string
  from?: string
  to?: string
  page: number
  perPage: number
}

export interface CancellationInput {
  classUuid: string
  date: string
  canceledBy: CanceledBy
  reason: string
  newDate?: string | null
  newTime?: string | null
  followUpAt?: string | null
  followUpRemarks?: string | null
}

export interface CancellationUpdateInput {
  canceledBy?: CanceledBy
  reason?: string
  newDate?: string | null
  newTime?: string | null
  status?: CancellationStatus
  followUpAt?: string | null
  followUpRemarks?: string | null
}

const studentUser = alias(users, 'cancel_student_user')
const teacherUser = alias(users, 'cancel_teacher_user')

function isValidDate(date: string) {
  const parsed = new Date(`${date}T00:00:00.000Z`)
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === date
  )
}

function isValidTime(time: string) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(time)
}

function baseQuery(db: ReturnType<typeof createDb>) {
  return db
    .select({
      id: classCancellations.id,
      uuid: classCancellations.uuid,
      classId: classCancellations.classId,
      classUuid: classes.uuid,
      date: classCancellations.date,
      periodMonth: classCancellations.periodMonth,
      canceledBy: classCancellations.canceledBy,
      reason: classCancellations.reason,
      newDate: classCancellations.newDate,
      newTime: classCancellations.newTime,
      status: classCancellations.status,
      followUpAt: classCancellations.followUpAt,
      followUpRemarks: classCancellations.followUpRemarks,
      createdAt: classCancellations.createdAt,
      studentUuid: students.uuid,
      studentName: studentUser.name,
      studentMode: students.mode,
      teacherUuid: teachers.uuid,
      teacherCode: teachers.code,
      teacherName: teacherUser.name,
    })
    .from(classCancellations)
    .innerJoin(classes, eq(classCancellations.classId, classes.id))
    .innerJoin(students, eq(classes.studentId, students.id))
    .innerJoin(studentUser, eq(students.userId, studentUser.id))
    .innerJoin(teachers, eq(classes.teacherId, teachers.id))
    .innerJoin(teacherUser, eq(teachers.userId, teacherUser.id))
}

export async function listCancellations(
  env: Env,
  filters: CancellationListFilters,
) {
  const db = createDb(env.DB)
  const conditions = []

  if (filters.status) {
    conditions.push(eq(classCancellations.status, filters.status as never))
  }
  if (filters.month) {
    conditions.push(eq(classCancellations.periodMonth, filters.month))
  }
  if (filters.from) {
    conditions.push(gte(classCancellations.date, filters.from))
  }
  if (filters.to) {
    conditions.push(lte(classCancellations.date, filters.to))
  }

  if (filters.classUuid) {
    const classRow = await db
      .select({ id: classes.id })
      .from(classes)
      .where(eq(classes.uuid, filters.classUuid))
      .get()
    if (classRow) conditions.push(eq(classCancellations.classId, classRow.id))
  }

  if (filters.studentUuid) {
    const student = await db
      .select({ id: students.id })
      .from(students)
      .where(eq(students.uuid, filters.studentUuid))
      .get()
    if (student) conditions.push(eq(classes.studentId, student.id))
  }

  if (filters.teacherUuid) {
    const teacher = await db
      .select({ id: teachers.id })
      .from(teachers)
      .where(eq(teachers.uuid, filters.teacherUuid))
      .get()
    if (teacher) conditions.push(eq(classes.teacherId, teacher.id))
  }

  if (filters.q?.trim()) {
    const search = `%${filters.q.trim()}%`
    conditions.push(
      or(
        like(studentUser.name, search),
        like(teacherUser.name, search),
        like(teachers.code, search),
        like(classCancellations.reason, search),
      )!,
    )
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined
  const offset = (filters.page - 1) * filters.perPage

  const totalRow = await db
    .select({ count: sql<number>`count(*)` })
    .from(classCancellations)
    .innerJoin(classes, eq(classCancellations.classId, classes.id))
    .innerJoin(students, eq(classes.studentId, students.id))
    .innerJoin(studentUser, eq(students.userId, studentUser.id))
    .innerJoin(teachers, eq(classes.teacherId, teachers.id))
    .innerJoin(teacherUser, eq(teachers.userId, teacherUser.id))
    .where(where)
    .get()

  const rows = await baseQuery(db)
    .where(where)
    .orderBy(desc(classCancellations.date), desc(classCancellations.id))
    .limit(filters.perPage)
    .offset(offset)
    .all()

  return {
    items: rows,
    pagination: {
      page: filters.page,
      perPage: filters.perPage,
      total: totalRow?.count ?? 0,
      totalPages: Math.max(
        1,
        Math.ceil((totalRow?.count ?? 0) / filters.perPage),
      ),
    },
  }
}

export async function getCancellationDetail(env: Env, uuid: string) {
  const db = createDb(env.DB)
  return baseQuery(db).where(eq(classCancellations.uuid, uuid)).get()
}

export async function createCancellation(
  env: Env,
  input: CancellationInput,
  actorId: number,
) {
  const db = createDb(env.DB)

  if (!isValidDate(input.date)) return { error: 'INVALID_DATE' as const }
  if (input.newDate && !isValidDate(input.newDate)) {
    return { error: 'INVALID_NEW_DATE' as const }
  }
  if (input.newTime && !isValidTime(input.newTime)) {
    return { error: 'INVALID_NEW_TIME' as const }
  }
  if (input.newTime && !input.newDate) {
    return { error: 'NEW_DATE_REQUIRED' as const }
  }

  const classRow = await db
    .select({
      id: classes.id,
      status: classes.status,
    })
    .from(classes)
    .where(eq(classes.uuid, input.classUuid))
    .get()

  if (!classRow) return { error: 'CLASS_NOT_FOUND' as const }
  if (classRow.status !== 'active') return { error: 'CLASS_NOT_ACTIVE' as const }

  const lesson = await db
    .select({ id: lessons.id })
    .from(lessons)
    .where(
      and(eq(lessons.classId, classRow.id), eq(lessons.date, input.date)),
    )
    .get()

  if (lesson) return { error: 'LESSON_EXISTS' as const }

  const existing = await db
    .select({ id: classCancellations.id })
    .from(classCancellations)
    .where(
      and(
        eq(classCancellations.classId, classRow.id),
        eq(classCancellations.date, input.date),
      ),
    )
    .get()

  if (existing) return { error: 'CANCELLATION_EXISTS' as const }

  const now = new Date().toISOString()
  const uuid = modelUuid('class_cancellations')
  const status: CancellationStatus = input.newDate ? 'rescheduled' : 'pending'

  await db.insert(classCancellations).values({
    uuid,
    classId: classRow.id,
    date: input.date,
    periodMonth: input.date.slice(0, 7),
    canceledBy: input.canceledBy,
    reason: input.reason,
    newDate: input.newDate || null,
    newTime: input.newTime || null,
    status,
    followUpAt: input.followUpAt || null,
    followUpRemarks: input.followUpRemarks || null,
    createdBy: actorId,
    createdAt: now,
  })

  await queueCancellationNotification(env, uuid)

  return { cancellationUuid: uuid }
}

export async function updateCancellation(
  env: Env,
  uuid: string,
  input: CancellationUpdateInput,
  actorId: number,
) {
  const db = createDb(env.DB)
  const row = await db
    .select({ id: classCancellations.id })
    .from(classCancellations)
    .where(eq(classCancellations.uuid, uuid))
    .get()

  if (!row) return { error: 'NOT_FOUND' as const }

  if (input.newDate && !isValidDate(input.newDate)) {
    return { error: 'INVALID_NEW_DATE' as const }
  }
  if (input.newTime && !isValidTime(input.newTime)) {
    return { error: 'INVALID_NEW_TIME' as const }
  }
  if (input.newTime && input.newDate === null) {
    return { error: 'NEW_DATE_REQUIRED' as const }
  }

  await db
    .update(classCancellations)
    .set({
      canceledBy: input.canceledBy,
      reason: input.reason,
      newDate: input.newDate,
      newTime: input.newTime,
      status: input.status,
      followUpAt: input.followUpAt,
      followUpRemarks: input.followUpRemarks,
      followUpBy: actorId,
    })
    .where(eq(classCancellations.id, row.id))

  return { ok: true as const }
}
