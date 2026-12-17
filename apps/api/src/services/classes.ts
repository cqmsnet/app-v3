import { and, asc, desc, eq, like, or, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/sqlite-core'
import {
  classSchedules,
  classes,
  createDb,
  lessons,
  modules,
  students,
  teachers,
  users,
} from '@cqms/db'
import type { Env } from '../types'
import { modelUuid } from '@cqms/shared'

export const CLASS_STATUSES = [
  'active',
  'rescheduled',
  'inactive',
  'removed',
] as const

export type ClassStatus = (typeof CLASS_STATUSES)[number]

export interface ClassListFilters {
  q?: string
  status?: string
  teacherUuid?: string
  studentUuid?: string
  page: number
  perPage: number
}

export interface ClassInput {
  studentUuid: string
  teacherUuid: string
  moduleId?: number | null
  startedAt: string
  remarks?: string | null
}

const studentUser = alias(users, 'class_student_user')
const teacherUser = alias(users, 'class_teacher_user')

export async function listClasses(env: Env, filters: ClassListFilters) {
  const db = createDb(env.DB)
  const conditions = []

  if (filters.status) conditions.push(eq(classes.status, filters.status as never))

  if (filters.teacherUuid) {
    const teacher = await db
      .select({ id: teachers.id })
      .from(teachers)
      .where(eq(teachers.uuid, filters.teacherUuid))
      .get()
    if (teacher) conditions.push(eq(classes.teacherId, teacher.id))
  }

  if (filters.studentUuid) {
    const student = await db
      .select({ id: students.id })
      .from(students)
      .where(eq(students.uuid, filters.studentUuid))
      .get()
    if (student) conditions.push(eq(classes.studentId, student.id))
  }

  if (filters.q?.trim()) {
    const search = `%${filters.q.trim()}%`
    conditions.push(
      or(
        like(studentUser.name, search),
        like(teacherUser.name, search),
        like(teachers.code, search),
      ),
    )
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined
  const offset = (filters.page - 1) * filters.perPage

  const totalRow = await db
    .select({ count: sql<number>`count(*)` })
    .from(classes)
    .innerJoin(students, eq(classes.studentId, students.id))
    .innerJoin(studentUser, eq(students.userId, studentUser.id))
    .innerJoin(teachers, eq(classes.teacherId, teachers.id))
    .innerJoin(teacherUser, eq(teachers.userId, teacherUser.id))
    .where(where)
    .get()

  const rows = await db
    .select({
      id: classes.id,
      uuid: classes.uuid,
      status: classes.status,
      startedAt: classes.startedAt,
      endedAt: classes.endedAt,
      remarks: classes.remarks,
      studentId: students.id,
      studentUuid: students.uuid,
      studentName: studentUser.name,
      teacherId: teachers.id,
      teacherUuid: teachers.uuid,
      teacherCode: teachers.code,
      teacherName: teacherUser.name,
      moduleName: modules.name,
      chapter: modules.chapter,
    })
    .from(classes)
    .innerJoin(students, eq(classes.studentId, students.id))
    .innerJoin(studentUser, eq(students.userId, studentUser.id))
    .innerJoin(teachers, eq(classes.teacherId, teachers.id))
    .innerJoin(teacherUser, eq(teachers.userId, teacherUser.id))
    .leftJoin(modules, eq(classes.moduleId, modules.id))
    .where(where)
    .orderBy(desc(classes.startedAt), desc(classes.id))
    .limit(filters.perPage)
    .offset(offset)
    .all()

  return {
    items: rows,
    pagination: {
      page: filters.page,
      perPage: filters.perPage,
      total: totalRow?.count ?? 0,
      totalPages: Math.max(1, Math.ceil((totalRow?.count ?? 0) / filters.perPage)),
    },
  }
}

export async function findClassByUuid(env: Env, uuid: string) {
  const db = createDb(env.DB)

  return db
    .select({
      id: classes.id,
      uuid: classes.uuid,
      status: classes.status,
      startedAt: classes.startedAt,
      endedAt: classes.endedAt,
      remarks: classes.remarks,
      transferredFromTeacherId: classes.transferredFromTeacherId,
      transferredToTeacherId: classes.transferredToTeacherId,
      studentId: students.id,
      studentUuid: students.uuid,
      studentName: studentUser.name,
      studentPhone: studentUser.phone,
      teacherId: teachers.id,
      teacherUuid: teachers.uuid,
      teacherCode: teachers.code,
      teacherName: teacherUser.name,
      moduleId: modules.id,
      moduleName: modules.name,
      chapter: modules.chapter,
      chapterLabel: modules.chapterLabel,
    })
    .from(classes)
    .innerJoin(students, eq(classes.studentId, students.id))
    .innerJoin(studentUser, eq(students.userId, studentUser.id))
    .innerJoin(teachers, eq(classes.teacherId, teachers.id))
    .innerJoin(teacherUser, eq(teachers.userId, teacherUser.id))
    .leftJoin(modules, eq(classes.moduleId, modules.id))
    .where(eq(classes.uuid, uuid))
    .get()
}

export async function getClassDetail(env: Env, uuid: string) {
  const db = createDb(env.DB)
  const classRow = await findClassByUuid(env, uuid)

  if (!classRow) return null

  const [recentLessons, studentClasses, weeklySchedule] = await Promise.all([
    db
      .select({
        id: lessons.id,
        uuid: lessons.uuid,
        date: lessons.date,
        grade: lessons.grade,
        moduleName: lessons.moduleName,
        chapter: lessons.chapter,
        credit: lessons.credit,
      })
      .from(lessons)
      .where(eq(lessons.classId, classRow.id))
      .orderBy(desc(lessons.date))
      .limit(8)
      .all(),
    db
      .select({
        id: classes.id,
        uuid: classes.uuid,
        status: classes.status,
        startedAt: classes.startedAt,
        endedAt: classes.endedAt,
        teacherCode: teachers.code,
        moduleName: modules.name,
      })
      .from(classes)
      .innerJoin(teachers, eq(classes.teacherId, teachers.id))
      .leftJoin(modules, eq(classes.moduleId, modules.id))
      .where(eq(classes.studentId, classRow.studentId))
      .orderBy(desc(classes.startedAt))
      .all(),
    db
      .select({
        id: classSchedules.id,
        uuid: classSchedules.uuid,
        day: classSchedules.day,
        startTime: classSchedules.startTime,
        endTime: classSchedules.endTime,
        status: classSchedules.status,
      })
      .from(classSchedules)
      .where(eq(classSchedules.classId, classRow.id))
      .all(),
  ])

  const dayOrder = [
    'monday',
    'tuesday',
    'wednesday',
    'thursday',
    'friday',
    'saturday',
    'sunday',
  ]

  weeklySchedule.sort((a, b) => {
    const dayDiff =
      dayOrder.indexOf(a.day ?? '') - dayOrder.indexOf(b.day ?? '')
    if (dayDiff !== 0) return dayDiff
    return a.startTime.localeCompare(b.startTime)
  })

  return {
    ...classRow,
    lessons: recentLessons,
    studentClasses,
    classSchedules: weeklySchedule,
  }
}

export async function getClassOptions(env: Env) {
  const db = createDb(env.DB)

  const [studentRows, teacherRows, moduleRows] = await Promise.all([
    db
      .select({
        uuid: students.uuid,
        name: users.name,
        phone: users.phone,
        status: students.status,
        mode: students.mode,
        teacherUuid: teachers.uuid,
      })
      .from(students)
      .innerJoin(users, eq(students.userId, users.id))
      .leftJoin(teachers, eq(students.currentTeacherId, teachers.id))
      .where(eq(students.status, 'active'))
      .orderBy(sql`lower(${users.name})`, asc(users.name))
      .all(),
    db
      .select({
        uuid: teachers.uuid,
        code: teachers.code,
        name: users.name,
        type: teachers.type,
      })
      .from(teachers)
      .innerJoin(users, eq(teachers.userId, users.id))
      .where(eq(teachers.status, 'active'))
      .orderBy(sql`lower(${users.name})`, asc(users.name))
      .all(),
    db.select().from(modules).orderBy(asc(modules.name)).all(),
  ])

  return {
    students: studentRows,
    teachers: teacherRows,
    modules: moduleRows,
  }
}

export async function createClass(
  env: Env,
  input: ClassInput,
  _actorId: number,
) {
  const db = createDb(env.DB)
  const student = await db
    .select()
    .from(students)
    .where(eq(students.uuid, input.studentUuid))
    .get()
  const teacher = await db
    .select()
    .from(teachers)
    .where(eq(teachers.uuid, input.teacherUuid))
    .get()

  if (!student) return { error: 'STUDENT_NOT_FOUND' as const }
  if (!teacher) return { error: 'TEACHER_NOT_FOUND' as const }
  if (teacher.status !== 'active') return { error: 'TEACHER_INACTIVE' as const }

  const activeClass = await db
    .select({ id: classes.id })
    .from(classes)
    .where(and(eq(classes.studentId, student.id), eq(classes.status, 'active')))
    .get()

  if (activeClass) return { error: 'ACTIVE_CLASS_EXISTS' as const }

  const now = new Date().toISOString()
  const uuid = modelUuid('classes')

  await db.insert(classes).values({
    uuid,
    studentId: student.id,
    teacherId: teacher.id,
    moduleId: input.moduleId ?? null,
    status: 'active',
    remarks: input.remarks || null,
    startedAt: input.startedAt,
    createdAt: now,
    updatedAt: now,
  })

  await db
    .update(students)
    .set({
      currentTeacherId: teacher.id,
      updatedAt: now,
    })
    .where(eq(students.id, student.id))

  return { classUuid: uuid }
}

export async function transferClass(
  env: Env,
  uuid: string,
  input: {
    teacherUuid: string
    moduleId?: number | null
    startedAt?: string
    remarks?: string | null
  },
  _actorId: number,
) {
  const db = createDb(env.DB)
  const classRow = await findClassByUuid(env, uuid)

  if (!classRow) return { error: 'NOT_FOUND' as const }
  if (classRow.status !== 'active') return { error: 'CLASS_NOT_ACTIVE' as const }

  const newTeacher = await db
    .select()
    .from(teachers)
    .where(eq(teachers.uuid, input.teacherUuid))
    .get()

  if (!newTeacher) return { error: 'TEACHER_NOT_FOUND' as const }
  if (newTeacher.status !== 'active') return { error: 'TEACHER_INACTIVE' as const }
  if (newTeacher.id === classRow.teacherId) return { error: 'SAME_TEACHER' as const }

  const now = new Date().toISOString()
  const startedAt = input.startedAt ?? now.slice(0, 10)
  const newUuid = modelUuid('classes')

  await db
    .update(classes)
    .set({
      status: 'removed',
      endedAt: now,
      transferredToTeacherId: newTeacher.id,
      remarks: input.remarks
        ? `${classRow.remarks ? `${classRow.remarks} | ` : ''}Transferred to ${newTeacher.code}: ${input.remarks}`
        : `${classRow.remarks ? `${classRow.remarks} | ` : ''}Transferred to ${newTeacher.code}`,
      updatedAt: now,
    })
    .where(eq(classes.id, classRow.id))

  // The old class no longer owns weekly slots. The operator reassigns the new
  // class after transfer, which also avoids carrying conflicts to the new
  // teacher's timetable.
  await db
    .delete(classSchedules)
    .where(eq(classSchedules.classId, classRow.id))

  await db.insert(classes).values({
    uuid: newUuid,
    studentId: classRow.studentId,
    teacherId: newTeacher.id,
    moduleId: input.moduleId ?? classRow.moduleId ?? null,
    status: 'active',
    remarks: input.remarks
      ? `Transferred from ${classRow.teacherCode}: ${input.remarks}`
      : `Transferred from ${classRow.teacherCode}`,
    transferredFromTeacherId: classRow.teacherId,
    startedAt,
    createdAt: now,
    updatedAt: now,
  })

  await db
    .update(students)
    .set({
      currentTeacherId: newTeacher.id,
      updatedAt: now,
    })
    .where(eq(students.id, classRow.studentId))

  return { classUuid: newUuid }
}

export async function endClass(
  env: Env,
  uuid: string,
  input: { reason: string; endedAt?: string },
) {
  const db = createDb(env.DB)
  const classRow = await findClassByUuid(env, uuid)

  if (!classRow) return { error: 'NOT_FOUND' as const }
  if (classRow.status !== 'active') return { error: 'CLASS_NOT_ACTIVE' as const }

  const now = new Date().toISOString()
  const existingRemarks = classRow.remarks?.trim()

  await db
    .update(classes)
    .set({
      status: 'removed',
      endedAt: input.endedAt ?? now,
      remarks: existingRemarks
        ? `${existingRemarks} | ${input.reason}`
        : input.reason,
      updatedAt: now,
    })
    .where(eq(classes.id, classRow.id))

  await db
    .delete(classSchedules)
    .where(eq(classSchedules.classId, classRow.id))

  const otherActive = await db
    .select({ id: classes.id })
    .from(classes)
    .where(and(eq(classes.studentId, classRow.studentId), eq(classes.status, 'active')))
    .get()

  if (!otherActive) {
    await db
      .update(students)
      .set({ currentTeacherId: null, updatedAt: now })
      .where(eq(students.id, classRow.studentId))
  }

  return { ok: true as const }
}
