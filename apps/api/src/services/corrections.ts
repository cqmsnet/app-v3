import { and, desc, eq, like, or, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/sqlite-core'
import {
  classes,
  createDb,
  lessonCorrections,
  lessons,
  students,
  teachers,
  users,
} from '@cqms/db'
import type { Env } from '../types'
import { adjustLessonCredit } from './credits'
import { modelUuid } from '@cqms/shared'

export const CORRECTION_STATUSES = ['pending', 'approved', 'rejected'] as const
export type CorrectionStatus = (typeof CORRECTION_STATUSES)[number]

export interface CorrectionProposal {
  timeStart?: string | null
  timeEnd?: string | null
  attended?: boolean
  absentReason?: string | null
  credit?: number
  creditHour?: number | null
  moduleName?: string | null
  chapter?: string | null
  pageFrom?: number | null
  pageTo?: number | null
  checklist?: string | null
  grade?: 'A' | 'B' | 'C' | null
  remarks?: string | null
}

export interface CorrectionListFilters {
  status?: string
  lessonUuid?: string
  teacherUuid?: string
  q?: string
  page: number
  perPage: number
}

const studentUser = alias(users, 'correction_student_user')
const teacherUser = alias(users, 'correction_teacher_user')
const requestorUser = alias(users, 'correction_requestor_user')
const deciderUser = alias(users, 'correction_decider_user')

export async function listCorrections(
  env: Env,
  filters: CorrectionListFilters,
) {
  const db = createDb(env.DB)
  const conditions = []

  if (filters.status) {
    conditions.push(eq(lessonCorrections.status, filters.status as never))
  }

  if (filters.lessonUuid) {
    const lesson = await db
      .select({ id: lessons.id })
      .from(lessons)
      .where(eq(lessons.uuid, filters.lessonUuid))
      .get()
    if (lesson) conditions.push(eq(lessonCorrections.lessonId, lesson.id))
  }

  if (filters.teacherUuid) {
    const teacher = await db
      .select({ id: teachers.id })
      .from(teachers)
      .where(eq(teachers.uuid, filters.teacherUuid))
      .get()
    if (teacher) conditions.push(eq(lessons.teacherId, teacher.id))
  }

  if (filters.q?.trim()) {
    const search = `%${filters.q.trim()}%`
    conditions.push(
      or(
        like(studentUser.name, search),
        like(teacherUser.name, search),
        like(teachers.code, search),
        like(lessonCorrections.reason, search),
      )!,
    )
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined
  const offset = (filters.page - 1) * filters.perPage

  const totalRow = await db
    .select({ count: sql<number>`count(*)` })
    .from(lessonCorrections)
    .innerJoin(lessons, eq(lessonCorrections.lessonId, lessons.id))
    .innerJoin(classes, eq(lessons.classId, classes.id))
    .innerJoin(students, eq(lessons.studentId, students.id))
    .innerJoin(studentUser, eq(students.userId, studentUser.id))
    .innerJoin(teachers, eq(lessons.teacherId, teachers.id))
    .innerJoin(teacherUser, eq(teachers.userId, teacherUser.id))
    .where(where)
    .get()

  const rows = await db
    .select({
      id: lessonCorrections.id,
      uuid: lessonCorrections.uuid,
      lessonUuid: lessons.uuid,
      lessonDate: lessons.date,
      lessonPeriodMonth: lessons.periodMonth,
      reason: lessonCorrections.reason,
      proposed: lessonCorrections.proposed,
      status: lessonCorrections.status,
      decisionNote: lessonCorrections.decisionNote,
      decidedAt: lessonCorrections.decidedAt,
      createdAt: lessonCorrections.createdAt,
      studentUuid: students.uuid,
      studentName: studentUser.name,
      teacherUuid: teachers.uuid,
      teacherCode: teachers.code,
      teacherName: teacherUser.name,
      requestedByName: requestorUser.name,
      decidedByName: deciderUser.name,
      classUuid: classes.uuid,
    })
    .from(lessonCorrections)
    .innerJoin(lessons, eq(lessonCorrections.lessonId, lessons.id))
    .innerJoin(classes, eq(lessons.classId, classes.id))
    .innerJoin(students, eq(lessons.studentId, students.id))
    .innerJoin(studentUser, eq(students.userId, studentUser.id))
    .innerJoin(teachers, eq(lessons.teacherId, teachers.id))
    .innerJoin(teacherUser, eq(teachers.userId, teacherUser.id))
    .leftJoin(
      requestorUser,
      eq(lessonCorrections.requestedBy, requestorUser.id),
    )
    .leftJoin(deciderUser, eq(lessonCorrections.decidedBy, deciderUser.id))
    .where(where)
    .orderBy(desc(lessonCorrections.createdAt))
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

export async function getCorrectionDetail(env: Env, uuid: string) {
  const db = createDb(env.DB)

  return db
    .select({
      id: lessonCorrections.id,
      uuid: lessonCorrections.uuid,
      lessonUuid: lessons.uuid,
      lessonDate: lessons.date,
      lessonPeriodMonth: lessons.periodMonth,
      reason: lessonCorrections.reason,
      proposed: lessonCorrections.proposed,
      status: lessonCorrections.status,
      decisionNote: lessonCorrections.decisionNote,
      decidedAt: lessonCorrections.decidedAt,
      createdAt: lessonCorrections.createdAt,
      studentName: studentUser.name,
      teacherCode: teachers.code,
      teacherName: teacherUser.name,
      requestedByName: requestorUser.name,
      decidedByName: deciderUser.name,
      classUuid: classes.uuid,
    })
    .from(lessonCorrections)
    .innerJoin(lessons, eq(lessonCorrections.lessonId, lessons.id))
    .innerJoin(classes, eq(lessons.classId, classes.id))
    .innerJoin(students, eq(lessons.studentId, students.id))
    .innerJoin(studentUser, eq(students.userId, studentUser.id))
    .innerJoin(teachers, eq(lessons.teacherId, teachers.id))
    .innerJoin(teacherUser, eq(teachers.userId, teacherUser.id))
    .leftJoin(
      requestorUser,
      eq(lessonCorrections.requestedBy, requestorUser.id),
    )
    .leftJoin(deciderUser, eq(lessonCorrections.decidedBy, deciderUser.id))
    .where(eq(lessonCorrections.uuid, uuid))
    .get()
}

export async function createCorrection(
  env: Env,
  lessonUuid: string,
  input: { reason: string; proposed: CorrectionProposal },
  actorId: number,
) {
  const db = createDb(env.DB)
  const lesson = await db
    .select({ id: lessons.id, periodMonth: lessons.periodMonth })
    .from(lessons)
    .where(eq(lessons.uuid, lessonUuid))
    .get()

  if (!lesson) return { error: 'LESSON_NOT_FOUND' as const }

  const pending = await db
    .select({ id: lessonCorrections.id })
    .from(lessonCorrections)
    .where(
      and(
        eq(lessonCorrections.lessonId, lesson.id),
        eq(lessonCorrections.status, 'pending'),
      ),
    )
    .get()

  if (pending) return { error: 'CORRECTION_PENDING' as const }

  const now = new Date().toISOString()
  const uuid = modelUuid('lesson_corrections')

  await db.insert(lessonCorrections).values({
    uuid,
    lessonId: lesson.id,
    requestedBy: actorId,
    reason: input.reason,
    proposed: JSON.stringify(input.proposed),
    status: 'pending',
    periodMonth: lesson.periodMonth,
    createdAt: now,
  })

  return { correctionUuid: uuid }
}

export async function approveCorrection(
  env: Env,
  uuid: string,
  actorId: number,
  decisionNote?: string | null,
) {
  const db = createDb(env.DB)
  const correction = await db
    .select()
    .from(lessonCorrections)
    .where(eq(lessonCorrections.uuid, uuid))
    .get()

  if (!correction) return { error: 'NOT_FOUND' as const }
  if (correction.status !== 'pending') {
    return { error: 'NOT_PENDING' as const }
  }

  let proposed: CorrectionProposal
  try {
    proposed = JSON.parse(correction.proposed) as CorrectionProposal
  } catch {
    return { error: 'INVALID_PROPOSAL' as const }
  }

  const lesson = await db
    .select({
      uuid: lessons.uuid,
      studentId: lessons.studentId,
      periodMonth: lessons.periodMonth,
      credit: lessons.credit,
      attended: lessons.attended,
    })
    .from(lessons)
    .where(eq(lessons.id, correction.lessonId))
    .get()

  if (!lesson) return { error: 'LESSON_NOT_FOUND' as const }

  const now = new Date().toISOString()
  const creditHour =
    proposed.creditHour ??
    (proposed.credit != null ? proposed.credit / 2 : undefined)

  await db
    .update(lessons)
    .set({
      timeStart: proposed.timeStart,
      timeEnd: proposed.timeEnd,
      attended: proposed.attended,
      absentReason: proposed.absentReason,
      credit: proposed.credit,
      creditHour,
      moduleName: proposed.moduleName,
      chapter: proposed.chapter,
      pageFrom: proposed.pageFrom,
      pageTo: proposed.pageTo,
      checklist: proposed.checklist,
      grade: proposed.grade,
      remarks: proposed.remarks,
      correctedBy: actorId,
      correctedAt: now,
      correctionReason: correction.reason,
    })
    .where(eq(lessons.id, correction.lessonId))

  await adjustLessonCredit(env, {
    lessonUuid: lesson.uuid,
    studentId: lesson.studentId,
    periodMonth: lesson.periodMonth,
    credit: proposed.credit ?? lesson.credit,
    attended: proposed.attended ?? lesson.attended,
    actorId,
    note: 'Approved lesson correction',
  })

  await db
    .update(lessonCorrections)
    .set({
      status: 'approved',
      decidedBy: actorId,
      decidedAt: now,
      decisionNote: decisionNote || null,
    })
    .where(eq(lessonCorrections.id, correction.id))

  return { ok: true as const }
}

export async function rejectCorrection(
  env: Env,
  uuid: string,
  actorId: number,
  decisionNote?: string | null,
) {
  const db = createDb(env.DB)
  const correction = await db
    .select({ id: lessonCorrections.id, status: lessonCorrections.status })
    .from(lessonCorrections)
    .where(eq(lessonCorrections.uuid, uuid))
    .get()

  if (!correction) return { error: 'NOT_FOUND' as const }
  if (correction.status !== 'pending') {
    return { error: 'NOT_PENDING' as const }
  }

  await db
    .update(lessonCorrections)
    .set({
      status: 'rejected',
      decidedBy: actorId,
      decidedAt: new Date().toISOString(),
      decisionNote: decisionNote || null,
    })
    .where(eq(lessonCorrections.id, correction.id))

  return { ok: true as const }
}
