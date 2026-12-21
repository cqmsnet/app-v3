import { and, asc, desc, eq, gte, like, lt, lte, or, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/sqlite-core'
import {
  chapterChecklists,
  classCancellations,
  classSchedules,
  classes,
  createDb,
  lessonCorrections,
  lessons,
  modules,
  students,
  teachers,
  users,
} from '@cqms/db'
import type { Env } from '../types'
import { adjustLessonCredit } from './credits'
import { queueLessonScoredNotification } from './notifications'
import { modelUuid } from '@cqms/shared'

export const LESSON_GRADES = ['A', 'B', 'C'] as const
export type LessonGrade = (typeof LESSON_GRADES)[number]

export interface LessonListFilters {
  q?: string
  studentUuid?: string
  teacherUuid?: string
  classUuid?: string
  month?: string
  from?: string
  to?: string
  grade?: string
  attended?: string
  page: number
  perPage: number
}

export interface LessonInput {
  classUuid: string
  date: string
  timeStart?: string | null
  timeEnd?: string | null
  attended?: boolean
  absentReason?: string | null
  credit: number
  creditHour?: number | null
  moduleName?: string | null
  chapter?: string | null
  pageFrom?: number | null
  pageTo?: number | null
  checklist?: string | null
  grade?: LessonGrade | null
  remarks?: string | null
}

export interface LessonUpdateInput {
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
  grade?: LessonGrade | null
  remarks?: string | null
  correctionReason: string
}

export interface TodayClassFilters {
  q?: string
  teacherUuid?: string
}

const studentUser = alias(users, 'lesson_student_user')
const teacherUser = alias(users, 'lesson_teacher_user')
const creatorUser = alias(users, 'lesson_creator_user')

function todayInMalaysia() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kuala_Lumpur',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

function currentMonthInMalaysia() {
  return todayInMalaysia().slice(0, 7)
}

function dayInMalaysia() {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kuala_Lumpur',
    weekday: 'long',
  })
    .format(new Date())
    .toLowerCase()
}

function dayForDate(date: string) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kuala_Lumpur',
    weekday: 'long',
  })
    .format(new Date(`${date}T00:00:00+08:00`))
    .toLowerCase()
}

function parseModuleChecklist(raw: string | null) {
  if (!raw) return []

  try {
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) return parsed.map(String)
    if (parsed && typeof parsed === 'object') {
      return Object.values(parsed).map(String)
    }
  } catch {
    return []
  }

  return []
}

function isValidDate(date: string) {
  const parsed = new Date(`${date}T00:00:00.000Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date
}

function isValidTime(time: string) {
  return /^\d{2}:\d{2}$/.test(time) && /^([01]\d|2[0-3]):[0-5]\d$/.test(time)
}

function timeToMinutes(time: string) {
  const parts = time.split(':').map(Number)
  return (parts[0] ?? 0) * 60 + (parts[1] ?? 0)
}

function addMinutesToTime(time: string, minutes: number) {
  const total = timeToMinutes(time) + minutes
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(
    total % 60,
  ).padStart(2, '0')}`
}

function validateLessonTimes(
  timeStart?: string | null,
  timeEnd?: string | null,
) {
  if (!timeStart && !timeEnd) return null
  if (!timeStart || !timeEnd) return 'INVALID_TIME' as const
  if (!isValidTime(timeStart) || !isValidTime(timeEnd)) {
    return 'INVALID_TIME' as const
  }
  if (timeToMinutes(timeEnd) <= timeToMinutes(timeStart)) {
    return 'INVALID_TIME' as const
  }
  return null
}

function validatePageRange(
  pageFrom?: number | null,
  pageTo?: number | null,
) {
  if (pageFrom == null && pageTo == null) return false
  if (pageFrom == null || pageTo == null) return true
  return pageTo < pageFrom
}

export async function getTodayClasses(
  env: Env,
  filters: TodayClassFilters,
) {
  const db = createDb(env.DB)
  const date = todayInMalaysia()
  const day = dayInMalaysia() as (typeof classSchedules.day.enumValues)[number]
  const conditions = [
    eq(classSchedules.day, day),
    eq(classSchedules.status, 'active'),
    eq(classes.status, 'active'),
  ]

  if (filters.teacherUuid) {
    const teacher = await db
      .select({ id: teachers.id })
      .from(teachers)
      .where(eq(teachers.uuid, filters.teacherUuid))
      .get()
    if (teacher) conditions.push(eq(classSchedules.teacherId, teacher.id))
  }

  if (filters.q?.trim()) {
    const search = `%${filters.q.trim()}%`
    conditions.push(
      or(
        like(studentUser.name, search),
        like(teacherUser.name, search),
        like(teachers.code, search),
        like(modules.name, search),
      )!,
    )
  }

  const scheduledRows = await db
    .select({
      scheduleUuid: classSchedules.uuid,
      classUuid: classes.uuid,
      classStatus: classes.status,
      studentUuid: students.uuid,
      studentName: studentUser.name,
      studentMode: students.mode,
      teacherUuid: teachers.uuid,
      teacherCode: teachers.code,
      teacherName: teacherUser.name,
      startTime: classSchedules.startTime,
      endTime: classSchedules.endTime,
      moduleName: modules.name,
      chapter: modules.chapter,
      lessonUuid: lessons.uuid,
      lessonGrade: lessons.grade,
      lessonAttended: lessons.attended,
      lessonCredit: lessons.credit,
      cancellationUuid: classCancellations.uuid,
      cancellationStatus: classCancellations.status,
      canceledBy: classCancellations.canceledBy,
      cancellationReason: classCancellations.reason,
      cancellationNewDate: classCancellations.newDate,
      cancellationNewTime: classCancellations.newTime,
      originalDate: sql<string | null>`null`,
    })
    .from(classSchedules)
    .innerJoin(classes, eq(classSchedules.classId, classes.id))
    .innerJoin(students, eq(classSchedules.studentId, students.id))
    .innerJoin(studentUser, eq(students.userId, studentUser.id))
    .innerJoin(teachers, eq(classSchedules.teacherId, teachers.id))
    .innerJoin(teacherUser, eq(teachers.userId, teacherUser.id))
    .leftJoin(modules, eq(classes.moduleId, modules.id))
    .leftJoin(
      lessons,
      and(
        eq(lessons.classId, classSchedules.classId),
        eq(lessons.date, date),
      ),
    )
    .leftJoin(
      classCancellations,
      and(
        eq(classCancellations.classId, classSchedules.classId),
        eq(classCancellations.date, date),
      ),
    )
    .where(and(...conditions))
    .orderBy(
      asc(classSchedules.startTime),
      asc(teachers.code),
      asc(studentUser.name),
    )
    .all()

  const rescheduledRows = await db
    .select({
      cancellationUuid: classCancellations.uuid,
      originalDate: classCancellations.date,
      newTime: classCancellations.newTime,
      classUuid: classes.uuid,
      classStatus: classes.status,
      studentUuid: students.uuid,
      studentName: studentUser.name,
      studentMode: students.mode,
      teacherUuid: teachers.uuid,
      teacherCode: teachers.code,
      teacherName: teacherUser.name,
      moduleName: modules.name,
      chapter: modules.chapter,
    })
    .from(classCancellations)
    .innerJoin(classes, eq(classCancellations.classId, classes.id))
    .innerJoin(students, eq(classes.studentId, students.id))
    .innerJoin(studentUser, eq(students.userId, studentUser.id))
    .innerJoin(teachers, eq(classes.teacherId, teachers.id))
    .innerJoin(teacherUser, eq(teachers.userId, teacherUser.id))
    .leftJoin(modules, eq(classes.moduleId, modules.id))
    .where(
      and(
        eq(classCancellations.newDate, date),
        eq(classCancellations.status, 'rescheduled'),
        eq(classes.status, 'active'),
      ),
    )
    .all()

  const existingClasses = new Set(scheduledRows.map((row) => row.classUuid))
  const scheduled = scheduledRows.map((row) => ({
    ...row,
    isRescheduled: false,
  }))
  const query = filters.q?.trim().toLowerCase()
  const replacements = rescheduledRows
    .filter((row) => !existingClasses.has(row.classUuid))
    .filter(
      (row) =>
        !filters.teacherUuid || row.teacherUuid === filters.teacherUuid,
    )
    .filter(
      (row) =>
        !query ||
        `${row.studentName} ${row.teacherName} ${row.teacherCode} ${
          row.moduleName ?? ''
        }`
          .toLowerCase()
          .includes(query),
    )
    .map((row) => ({
      scheduleUuid: row.cancellationUuid,
      classUuid: row.classUuid,
      classStatus: row.classStatus,
      studentUuid: row.studentUuid,
      studentName: row.studentName,
      studentMode: row.studentMode,
      teacherUuid: row.teacherUuid,
      teacherCode: row.teacherCode,
      teacherName: row.teacherName,
      startTime: row.newTime ?? '—',
      endTime: row.newTime ? addMinutesToTime(row.newTime, 30) : '—',
      moduleName: row.moduleName,
      chapter: row.chapter,
      lessonUuid: null,
      lessonGrade: null,
      lessonAttended: null,
      lessonCredit: null,
      cancellationUuid: row.cancellationUuid,
      cancellationStatus: 'rescheduled' as const,
      canceledBy: null,
      cancellationReason: null,
      cancellationNewDate: date,
      cancellationNewTime: row.newTime,
      isRescheduled: true,
      originalDate: row.originalDate,
    }))

  const items = [...scheduled, ...replacements].sort((a, b) => {
    if (a.startTime !== b.startTime) {
      return a.startTime.localeCompare(b.startTime)
    }
    return a.studentName.localeCompare(b.studentName)
  })

  const scored = items.filter((row) => row.lessonUuid).length
  const canceled = items.filter(
    (row) =>
      row.cancellationUuid &&
      row.cancellationStatus !== 'rescheduled' &&
      !row.lessonUuid &&
      !row.isRescheduled,
  ).length
  const rescheduled = items.filter(
    (row) => row.cancellationStatus === 'rescheduled' || row.isRescheduled,
  ).length
  const teachersToday = new Set(items.map((row) => row.teacherUuid))

  return {
    date,
    day,
    items,
    summary: {
      total: items.length,
      scored,
      canceled,
      rescheduled,
      pending: items.length - scored - canceled - rescheduled,
      teachers: teachersToday.size,
      absent: items.filter(
        (row) => row.lessonUuid && row.lessonAttended === false,
      ).length,
    },
  }
}

export async function getLessonClassOptions(
  env: Env,
  teacherUuid?: string,
) {
  const db = createDb(env.DB)
  const conditions = [
    eq(classes.status, 'active'),
    eq(students.status, 'active'),
  ]
  if (teacherUuid) conditions.push(eq(teachers.uuid, teacherUuid))

  const rows = await db
    .select({
      uuid: classes.uuid,
      studentUuid: students.uuid,
      studentName: studentUser.name,
      studentMode: students.mode,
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
    .where(and(...conditions))
    .orderBy(asc(studentUser.name))
    .all()

  return rows
}

export async function getLessonPrefill(
  env: Env,
  classUuid: string,
  date?: string,
) {
  const db = createDb(env.DB)
  const targetDate = date ?? todayInMalaysia()

  if (!isValidDate(targetDate)) return { error: 'INVALID_DATE' as const }

  const classRow = await db
    .select({
      id: classes.id,
      uuid: classes.uuid,
      status: classes.status,
      startedAt: classes.startedAt,
      studentId: students.id,
      studentUuid: students.uuid,
      studentName: studentUser.name,
      studentMode: students.mode,
      studentStatus: students.status,
      studentCurrentPage: students.currentPage,
      teacherId: teachers.id,
      teacherUuid: teachers.uuid,
      teacherCode: teachers.code,
      teacherName: teacherUser.name,
      teacherStatus: teachers.status,
      moduleId: modules.id,
      moduleName: modules.name,
      chapter: modules.chapter,
      chapterLabel: modules.chapterLabel,
      chapterFrom: modules.chapterFrom,
      chapterTo: modules.chapterTo,
      moduleChecklist: modules.checklist,
    })
    .from(classes)
    .innerJoin(students, eq(classes.studentId, students.id))
    .innerJoin(studentUser, eq(students.userId, studentUser.id))
    .innerJoin(teachers, eq(classes.teacherId, teachers.id))
    .innerJoin(teacherUser, eq(teachers.userId, teacherUser.id))
    .leftJoin(modules, eq(classes.moduleId, modules.id))
    .where(eq(classes.uuid, classUuid))
    .get()

  if (!classRow) return { error: 'CLASS_NOT_FOUND' as const }

  const day = dayForDate(targetDate)

  const [schedule, existingLesson, previousLesson, checklistRows] =
    await Promise.all([
      db
        .select({
          uuid: classSchedules.uuid,
          day: classSchedules.day,
          startTime: classSchedules.startTime,
          endTime: classSchedules.endTime,
        })
        .from(classSchedules)
        .where(
          and(
            eq(classSchedules.classId, classRow.id),
            eq(classSchedules.day, day as never),
            eq(classSchedules.status, 'active'),
          ),
        )
        .orderBy(asc(classSchedules.startTime))
        .get(),
      db
        .select({
          uuid: lessons.uuid,
          timeStart: lessons.timeStart,
          timeEnd: lessons.timeEnd,
          attended: lessons.attended,
          absentReason: lessons.absentReason,
          credit: lessons.credit,
          creditHour: lessons.creditHour,
          moduleName: lessons.moduleName,
          chapter: lessons.chapter,
          pageFrom: lessons.pageFrom,
          pageTo: lessons.pageTo,
          checklist: lessons.checklist,
          grade: lessons.grade,
          remarks: lessons.remarks,
          correctionReason: lessons.correctionReason,
          correctedAt: lessons.correctedAt,
        })
        .from(lessons)
        .where(
          and(
            eq(lessons.classId, classRow.id),
            eq(lessons.date, targetDate),
          ),
        )
        .get(),
      db
        .select({
          date: lessons.date,
          moduleName: lessons.moduleName,
          chapter: lessons.chapter,
          pageFrom: lessons.pageFrom,
          pageTo: lessons.pageTo,
          grade: lessons.grade,
          credit: lessons.credit,
        })
        .from(lessons)
        .where(
          and(
            eq(lessons.classId, classRow.id),
            lt(lessons.date, targetDate),
          ),
        )
        .orderBy(desc(lessons.date), desc(lessons.id))
        .get(),
      classRow.moduleId
        ? db
            .select({ name: chapterChecklists.name })
            .from(chapterChecklists)
            .where(
              and(
                eq(chapterChecklists.moduleId, classRow.moduleId),
                eq(chapterChecklists.available, true),
              ),
            )
            .all()
        : Promise.resolve([]),
    ])

  const checklistFields = [
    ...new Set([
      ...parseModuleChecklist(classRow.moduleChecklist),
      ...checklistRows.map((row) => row.name),
    ]),
  ]

  const durationMinutes = schedule
    ? timeToMinutes(schedule.endTime) - timeToMinutes(schedule.startTime)
    : 30
  const suggestedCredit =
    existingLesson?.credit ?? Math.max(1, Math.round(durationMinutes / 30))
  const suggestedPageFrom =
    existingLesson?.pageFrom ??
    (previousLesson?.pageTo != null
      ? previousLesson.pageTo + 1
      : classRow.studentCurrentPage != null
        ? classRow.studentCurrentPage + 1
        : classRow.chapterFrom ?? null)

  return {
    date: targetDate,
    day,
    class: {
      uuid: classRow.uuid,
      status: classRow.status,
      startedAt: classRow.startedAt,
      studentUuid: classRow.studentUuid,
      studentName: classRow.studentName,
      studentMode: classRow.studentMode,
      studentStatus: classRow.studentStatus,
      teacherUuid: classRow.teacherUuid,
      teacherCode: classRow.teacherCode,
      teacherName: classRow.teacherName,
      teacherStatus: classRow.teacherStatus,
      moduleId: classRow.moduleId,
      moduleName: classRow.moduleName,
      chapter: classRow.chapter,
      chapterLabel: classRow.chapterLabel,
      chapterFrom: classRow.chapterFrom,
      chapterTo: classRow.chapterTo,
    },
    schedule: schedule ?? null,
    existingLesson: existingLesson ?? null,
    previousLesson: previousLesson ?? null,
    checklistFields,
    suggested: {
      timeStart: existingLesson?.timeStart ?? schedule?.startTime ?? null,
      timeEnd: existingLesson?.timeEnd ?? schedule?.endTime ?? null,
      moduleName: existingLesson?.moduleName ?? classRow.moduleName ?? null,
      chapter: existingLesson?.chapter ?? classRow.chapter ?? null,
      pageFrom: suggestedPageFrom,
      pageTo: existingLesson?.pageTo ?? suggestedPageFrom,
      credit: suggestedCredit,
      creditHour: existingLesson?.creditHour ?? suggestedCredit / 2,
    },
  }
}

export async function listLessons(env: Env, filters: LessonListFilters) {
  const db = createDb(env.DB)
  const conditions = []

  if (filters.month) conditions.push(eq(lessons.periodMonth, filters.month))
  if (filters.from) conditions.push(gte(lessons.date, filters.from))
  if (filters.to) conditions.push(lte(lessons.date, filters.to))
  if (filters.grade) conditions.push(eq(lessons.grade, filters.grade as never))
  if (filters.attended === 'true') conditions.push(eq(lessons.attended, true))
  if (filters.attended === 'false') conditions.push(eq(lessons.attended, false))

  if (filters.classUuid) {
    const classRow = await db
      .select({ id: classes.id })
      .from(classes)
      .where(eq(classes.uuid, filters.classUuid))
      .get()
    if (classRow) conditions.push(eq(lessons.classId, classRow.id))
  }

  if (filters.studentUuid) {
    const student = await db
      .select({ id: students.id })
      .from(students)
      .where(eq(students.uuid, filters.studentUuid))
      .get()
    if (student) conditions.push(eq(lessons.studentId, student.id))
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
        like(lessons.moduleName, search),
      ),
    )
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined
  const offset = (filters.page - 1) * filters.perPage

  const totalRow = await db
    .select({ count: sql<number>`count(*)` })
    .from(lessons)
    .innerJoin(classes, eq(lessons.classId, classes.id))
    .innerJoin(students, eq(lessons.studentId, students.id))
    .innerJoin(studentUser, eq(students.userId, studentUser.id))
    .innerJoin(teachers, eq(lessons.teacherId, teachers.id))
    .innerJoin(teacherUser, eq(teachers.userId, teacherUser.id))
    .where(where)
    .get()

  const summaryRow = await db
    .select({
      total: sql<number>`count(*)`,
      attended: sql<number>`sum(case when ${lessons.attended} = 1 then 1 else 0 end)`,
      absent: sql<number>`sum(case when ${lessons.attended} = 0 then 1 else 0 end)`,
      gradeA: sql<number>`sum(case when ${lessons.grade} = 'A' then 1 else 0 end)`,
      gradeB: sql<number>`sum(case when ${lessons.grade} = 'B' then 1 else 0 end)`,
      gradeC: sql<number>`sum(case when ${lessons.grade} = 'C' then 1 else 0 end)`,
      credit: sql<number>`coalesce(sum(${lessons.credit}), 0)`,
      creditHour: sql<number>`coalesce(sum(${lessons.creditHour}), 0)`,
    })
    .from(lessons)
    .innerJoin(classes, eq(lessons.classId, classes.id))
    .innerJoin(students, eq(lessons.studentId, students.id))
    .innerJoin(studentUser, eq(students.userId, studentUser.id))
    .innerJoin(teachers, eq(lessons.teacherId, teachers.id))
    .innerJoin(teacherUser, eq(teachers.userId, teacherUser.id))
    .where(where)
    .get()

  const rows = await db
    .select({
      id: lessons.id,
      uuid: lessons.uuid,
      date: lessons.date,
      periodMonth: lessons.periodMonth,
      timeStart: lessons.timeStart,
      timeEnd: lessons.timeEnd,
      attended: lessons.attended,
      absentReason: lessons.absentReason,
      credit: lessons.credit,
      creditHour: lessons.creditHour,
      moduleName: lessons.moduleName,
      chapter: lessons.chapter,
      pageFrom: lessons.pageFrom,
      pageTo: lessons.pageTo,
      grade: lessons.grade,
      remarks: lessons.remarks,
      studentUuid: students.uuid,
      studentName: studentUser.name,
      teacherUuid: teachers.uuid,
      teacherCode: teachers.code,
      teacherName: teacherUser.name,
      classUuid: classes.uuid,
    })
    .from(lessons)
    .innerJoin(classes, eq(lessons.classId, classes.id))
    .innerJoin(students, eq(lessons.studentId, students.id))
    .innerJoin(studentUser, eq(students.userId, studentUser.id))
    .innerJoin(teachers, eq(lessons.teacherId, teachers.id))
    .innerJoin(teacherUser, eq(teachers.userId, teacherUser.id))
    .where(where)
    .orderBy(desc(lessons.date), desc(lessons.id))
    .limit(filters.perPage)
    .offset(offset)
    .all()

  return {
    items: rows,
    summary: {
      total: Number(summaryRow?.total ?? 0),
      attended: Number(summaryRow?.attended ?? 0),
      absent: Number(summaryRow?.absent ?? 0),
      gradeA: Number(summaryRow?.gradeA ?? 0),
      gradeB: Number(summaryRow?.gradeB ?? 0),
      gradeC: Number(summaryRow?.gradeC ?? 0),
      credit: Number(summaryRow?.credit ?? 0),
      creditHour: Number(summaryRow?.creditHour ?? 0),
    },
    pagination: {
      page: filters.page,
      perPage: filters.perPage,
      total: totalRow?.count ?? 0,
      totalPages: Math.max(1, Math.ceil((totalRow?.count ?? 0) / filters.perPage)),
    },
  }
}

export async function getLessonDetail(env: Env, uuid: string) {
  const db = createDb(env.DB)

  const lesson = await db
    .select({
      id: lessons.id,
      uuid: lessons.uuid,
      date: lessons.date,
      periodMonth: lessons.periodMonth,
      timeStart: lessons.timeStart,
      timeEnd: lessons.timeEnd,
      attended: lessons.attended,
      absentReason: lessons.absentReason,
      credit: lessons.credit,
      creditHour: lessons.creditHour,
      moduleName: lessons.moduleName,
      chapter: lessons.chapter,
      pageFrom: lessons.pageFrom,
      pageTo: lessons.pageTo,
      checklist: lessons.checklist,
      grade: lessons.grade,
      remarks: lessons.remarks,
      createdBy: lessons.createdBy,
      createdByName: creatorUser.name,
      createdAt: lessons.createdAt,
      correctedBy: lessons.correctedBy,
      correctedAt: lessons.correctedAt,
      correctionReason: lessons.correctionReason,
      classUuid: classes.uuid,
      classStatus: classes.status,
      studentUuid: students.uuid,
      studentName: studentUser.name,
      studentStatus: students.status,
      studentPhone: studentUser.phone,
      teacherUuid: teachers.uuid,
      teacherCode: teachers.code,
      teacherName: teacherUser.name,
      teacherStatus: teachers.status,
    })
    .from(lessons)
    .innerJoin(classes, eq(lessons.classId, classes.id))
    .innerJoin(students, eq(lessons.studentId, students.id))
    .innerJoin(studentUser, eq(students.userId, studentUser.id))
    .innerJoin(teachers, eq(lessons.teacherId, teachers.id))
    .innerJoin(teacherUser, eq(teachers.userId, teacherUser.id))
    .leftJoin(creatorUser, eq(lessons.createdBy, creatorUser.id))
    .where(eq(lessons.uuid, uuid))
    .get()

  if (!lesson) return null

  const corrections = await db
    .select()
    .from(lessonCorrections)
    .where(eq(lessonCorrections.lessonId, lesson.id))
    .orderBy(desc(lessonCorrections.createdAt))
    .all()

  return { ...lesson, corrections }
}

export async function createLesson(
  env: Env,
  input: LessonInput,
  actorId: number,
  teacherScopeUuid?: string,
) {
  const db = createDb(env.DB)

  if (!isValidDate(input.date)) return { error: 'INVALID_DATE' as const }
  if (input.date > todayInMalaysia()) return { error: 'FUTURE_DATE' as const }
  if (teacherScopeUuid && input.date.slice(0, 7) !== currentMonthInMalaysia()) {
    return { error: 'LESSON_MONTH_CLOSED' as const }
  }

  const timeError = validateLessonTimes(input.timeStart, input.timeEnd)
  if (timeError) return { error: timeError }

  if (validatePageRange(input.pageFrom, input.pageTo)) {
    return { error: 'INVALID_PAGE_RANGE' as const }
  }

  const classRow = await db
    .select({
      id: classes.id,
      uuid: classes.uuid,
      status: classes.status,
      studentId: classes.studentId,
      teacherId: classes.teacherId,
      moduleName: modules.name,
      chapter: modules.chapter,
      studentStatus: students.status,
      studentName: users.name,
      teacherStatus: teachers.status,
      teacherUuid: teachers.uuid,
    })
    .from(classes)
    .innerJoin(students, eq(classes.studentId, students.id))
    .innerJoin(users, eq(students.userId, users.id))
    .innerJoin(teachers, eq(classes.teacherId, teachers.id))
    .leftJoin(modules, eq(classes.moduleId, modules.id))
    .where(eq(classes.uuid, input.classUuid))
    .get()

  if (!classRow) return { error: 'CLASS_NOT_FOUND' as const }
  if (teacherScopeUuid && classRow.teacherUuid !== teacherScopeUuid) {
    return { error: 'FORBIDDEN' as const }
  }
  if (classRow.status !== 'active') return { error: 'CLASS_NOT_ACTIVE' as const }
  if (classRow.studentStatus !== 'active') {
    return { error: 'STUDENT_INACTIVE' as const }
  }
  if (classRow.teacherStatus !== 'active') {
    return { error: 'TEACHER_INACTIVE' as const }
  }

  const existing = await db
    .select({ id: lessons.id })
    .from(lessons)
    .where(
      and(eq(lessons.classId, classRow.id), eq(lessons.date, input.date)),
    )
    .get()

  if (existing) return { error: 'LESSON_EXISTS' as const }

  const now = new Date().toISOString()
  const uuid = modelUuid('lessons')
  const creditHour = input.creditHour ?? input.credit / 2

  await db.insert(lessons).values({
    uuid,
    classId: classRow.id,
    teacherId: classRow.teacherId,
    studentId: classRow.studentId,
    date: input.date,
    periodMonth: input.date.slice(0, 7),
    timeStart: input.timeStart || null,
    timeEnd: input.timeEnd || null,
    attended: input.attended ?? true,
    absentReason: input.absentReason || null,
    credit: input.credit,
    creditHour,
    moduleName: input.moduleName || classRow.moduleName || null,
    chapter: input.chapter || classRow.chapter || null,
    pageFrom: input.pageFrom ?? null,
    pageTo: input.pageTo ?? null,
    checklist: input.checklist || null,
    grade: input.grade ?? null,
    remarks: input.remarks || null,
    createdBy: actorId,
    createdAt: now,
  })

  await adjustLessonCredit(env, {
    lessonUuid: uuid,
    studentId: classRow.studentId,
    periodMonth: input.date.slice(0, 7),
    credit: input.credit,
    attended: input.attended ?? true,
    actorId,
    note: 'Lesson score submitted',
  })

  await queueLessonScoredNotification(env, uuid)

  return { lessonUuid: uuid }
}

export async function updateLesson(
  env: Env,
  uuid: string,
  input: LessonUpdateInput,
  actorId: number,
  teacherScopeUuid?: string,
) {
  const db = createDb(env.DB)
  const lesson = await db
    .select({
      id: lessons.id,
      uuid: lessons.uuid,
      credit: lessons.credit,
      creditHour: lessons.creditHour,
      attended: lessons.attended,
      absentReason: lessons.absentReason,
      timeStart: lessons.timeStart,
      timeEnd: lessons.timeEnd,
      moduleName: lessons.moduleName,
      chapter: lessons.chapter,
      pageFrom: lessons.pageFrom,
      pageTo: lessons.pageTo,
      checklist: lessons.checklist,
      grade: lessons.grade,
      remarks: lessons.remarks,
      studentId: lessons.studentId,
      periodMonth: lessons.periodMonth,
      teacherUuid: teachers.uuid,
    })
    .from(lessons)
    .innerJoin(classes, eq(lessons.classId, classes.id))
    .innerJoin(teachers, eq(lessons.teacherId, teachers.id))
    .where(eq(lessons.uuid, uuid))
    .get()

  if (!lesson) return { error: 'NOT_FOUND' as const }
  if (teacherScopeUuid && lesson.teacherUuid !== teacherScopeUuid) {
    return { error: 'FORBIDDEN' as const }
  }
  if (teacherScopeUuid && lesson.periodMonth !== currentMonthInMalaysia()) {
    return { error: 'CORRECTION_MONTH_CLOSED' as const }
  }

  const nextTimeStart =
    input.timeStart === undefined ? lesson.timeStart : input.timeStart
  const nextTimeEnd =
    input.timeEnd === undefined ? lesson.timeEnd : input.timeEnd
  const nextAttended =
    input.attended === undefined ? lesson.attended : input.attended
  const nextAbsentReason =
    input.absentReason === undefined ? lesson.absentReason : input.absentReason
  const nextModuleName =
    input.moduleName === undefined ? lesson.moduleName : input.moduleName
  const nextChapter =
    input.chapter === undefined ? lesson.chapter : input.chapter
  const nextPageFrom =
    input.pageFrom === undefined ? lesson.pageFrom : input.pageFrom
  const nextPageTo =
    input.pageTo === undefined ? lesson.pageTo : input.pageTo
  const nextChecklist =
    input.checklist === undefined ? lesson.checklist : input.checklist
  const nextGrade = input.grade === undefined ? lesson.grade : input.grade
  const nextRemarks =
    input.remarks === undefined ? lesson.remarks : input.remarks
  const nextCredit = input.credit ?? lesson.credit
  const nextCreditHour =
    input.creditHour != null
      ? input.creditHour
      : input.credit !== undefined
        ? nextCredit / 2
        : lesson.creditHour

  if (input.timeStart !== undefined || input.timeEnd !== undefined) {
    const timeError = validateLessonTimes(nextTimeStart, nextTimeEnd)
    if (timeError) return { error: timeError }
  }

  if (input.pageFrom !== undefined || input.pageTo !== undefined) {
    if (validatePageRange(nextPageFrom, nextPageTo)) {
      return { error: 'INVALID_PAGE_RANGE' as const }
    }
  }

  const now = new Date().toISOString()

  await db
    .update(lessons)
    .set({
      timeStart: nextTimeStart,
      timeEnd: nextTimeEnd,
      attended: nextAttended,
      absentReason: nextAbsentReason,
      credit: nextCredit,
      creditHour: nextCreditHour,
      moduleName: nextModuleName,
      chapter: nextChapter,
      pageFrom: nextPageFrom,
      pageTo: nextPageTo,
      checklist: nextChecklist,
      grade: nextGrade,
      remarks: nextRemarks,
      correctedBy: actorId,
      correctedAt: now,
      correctionReason: input.correctionReason,
    })
    .where(eq(lessons.id, lesson.id))

  await db.insert(lessonCorrections).values({
    uuid: modelUuid('lesson_corrections'),
    lessonId: lesson.id,
    requestedBy: actorId,
    reason: input.correctionReason,
    proposed: JSON.stringify({
      timeStart: nextTimeStart,
      timeEnd: nextTimeEnd,
      attended: nextAttended,
      absentReason: nextAbsentReason,
      credit: nextCredit,
      creditHour: nextCreditHour,
      moduleName: nextModuleName,
      chapter: nextChapter,
      pageFrom: nextPageFrom,
      pageTo: nextPageTo,
      checklist: nextChecklist,
      grade: nextGrade,
      remarks: nextRemarks,
    }),
    status: 'approved',
    decidedBy: actorId,
    decidedAt: now,
    decisionNote: 'Direct correction',
    periodMonth: lesson.periodMonth,
    createdAt: now,
  })

  await adjustLessonCredit(env, {
    lessonUuid: lesson.uuid,
    studentId: lesson.studentId,
    periodMonth: lesson.periodMonth,
    credit: nextCredit,
    attended: nextAttended,
    actorId,
    note: 'Lesson corrected',
  })

  return { ok: true as const }
}
