import { and, eq } from 'drizzle-orm'
import {
  classSchedules,
  classes,
  createDb,
  students,
  teacherSlots,
  teachers,
  users,
} from '@cqms/db'
import type { Env } from '../types'
import { modelUuid } from '@cqms/shared'

export const DAYS = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
] as const

export type Day = (typeof DAYS)[number]

const SLOT_MINUTES = 30
const DAY_START_MINUTES = 7 * 60
const DAY_END_MINUTES = 23 * 60

export interface AssignScheduleInput {
  teacherUuid: string
  studentUuid: string
  day: string
  startTime: string
}

function timeToMinutes(time: string) {
  const parts = time.split(':').map(Number)
  return (parts[0] ?? 0) * 60 + (parts[1] ?? 0)
}

function minutesToTime(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(
    minutes % 60,
  ).padStart(2, '0')}`
}

export function isValidSlot(day: string, startTime: string) {
  if (!DAYS.includes(day as never)) return false
  if (!/^\d{2}:\d{2}$/.test(startTime)) return false

  const start = timeToMinutes(startTime)
  const end = start + SLOT_MINUTES

  return (
    start >= DAY_START_MINUTES &&
    end <= DAY_END_MINUTES &&
    start % SLOT_MINUTES === 0
  )
}

export async function assignClassSchedule(
  env: Env,
  input: AssignScheduleInput,
) {
  if (!isValidSlot(input.day, input.startTime)) {
    return { error: 'SLOT_INVALID' as const }
  }

  const db = createDb(env.DB)
  const teacher = await db
    .select({
      id: teachers.id,
      code: teachers.code,
      status: teachers.status,
    })
    .from(teachers)
    .where(eq(teachers.uuid, input.teacherUuid))
    .get()

  if (!teacher) return { error: 'TEACHER_NOT_FOUND' as const }
  if (teacher.status !== 'active') return { error: 'TEACHER_INACTIVE' as const }

  const student = await db
    .select({
      id: students.id,
      uuid: students.uuid,
      status: students.status,
      name: users.name,
    })
    .from(students)
    .innerJoin(users, eq(students.userId, users.id))
    .where(eq(students.uuid, input.studentUuid))
    .get()

  if (!student) return { error: 'STUDENT_NOT_FOUND' as const }
  if (student.status !== 'active') return { error: 'STUDENT_INACTIVE' as const }

  const activeClass = await db
    .select({ id: classes.id, uuid: classes.uuid })
    .from(classes)
    .where(
      and(
        eq(classes.studentId, student.id),
        eq(classes.teacherId, teacher.id),
        eq(classes.status, 'active'),
      ),
    )
    .get()

  if (!activeClass) return { error: 'ACTIVE_CLASS_REQUIRED' as const }

  const blocked = await db
    .select({ id: teacherSlots.id })
    .from(teacherSlots)
    .where(
      and(
        eq(teacherSlots.teacherId, teacher.id),
        eq(teacherSlots.day, input.day as never),
        eq(teacherSlots.startTime, input.startTime),
        eq(teacherSlots.status, 'blocked'),
      ),
    )
    .get()

  if (blocked) return { error: 'SLOT_BLOCKED' as const }

  const teacherBooking = await db
    .select({ id: classSchedules.id })
    .from(classSchedules)
    .where(
      and(
        eq(classSchedules.teacherId, teacher.id),
        eq(classSchedules.day, input.day as never),
        eq(classSchedules.startTime, input.startTime),
      ),
    )
    .get()

  if (teacherBooking) return { error: 'TEACHER_SLOT_TAKEN' as const }

  const studentBooking = await db
    .select({ id: classSchedules.id })
    .from(classSchedules)
    .where(
      and(
        eq(classSchedules.studentId, student.id),
        eq(classSchedules.day, input.day as never),
        eq(classSchedules.startTime, input.startTime),
      ),
    )
    .get()

  if (studentBooking) return { error: 'STUDENT_SLOT_TAKEN' as const }

  const now = new Date().toISOString()
  const scheduleUuid = modelUuid('class_schedules')
  const endTime = minutesToTime(
    timeToMinutes(input.startTime) + SLOT_MINUTES,
  )

  try {
    await db.insert(classSchedules).values({
      uuid: scheduleUuid,
      classId: activeClass.id,
      teacherId: teacher.id,
      studentId: student.id,
      day: input.day as Day,
      startTime: input.startTime,
      endTime,
      status: 'active',
      createdAt: now,
      updatedAt: now,
    })
  } catch {
    return { error: 'SLOT_TAKEN' as const }
  }

  return {
    scheduleUuid,
    classUuid: activeClass.uuid,
  }
}

export async function unassignClassSchedule(env: Env, uuid: string) {
  const db = createDb(env.DB)
  const schedule = await db
    .select({ id: classSchedules.id })
    .from(classSchedules)
    .where(eq(classSchedules.uuid, uuid))
    .get()

  if (!schedule) return { error: 'NOT_FOUND' as const }

  await db.delete(classSchedules).where(eq(classSchedules.id, schedule.id))

  return { ok: true as const }
}
