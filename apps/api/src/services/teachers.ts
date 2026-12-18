import {
  and,
  asc,
  desc,
  eq,
  inArray,
  isNull,
  like,
  or,
  sql,
} from 'drizzle-orm'
import {
  classSchedules,
  classes,
  createDb,
  lessons,
  payouts,
  roles,
  students,
  teacherProfiles,
  teacherScoreLinks,
  teacherSlots,
  teacherTerms,
  teachers,
  userInvites,
  userProfiles,
  userRoles,
  users,
} from '@cqms/db'
import { randomToken, sha256Hex } from '../lib/crypto'
import type { Env } from '../types'
import { modelUuid } from '@cqms/shared'

export const TEACHER_TYPES = ['teacher', 'supervisor'] as const
export const TEACHER_STATUSES = [
  'active',
  'inactive',
  'probation',
  'terminated',
] as const
export const TEACHER_TERMS = [
  'supervisor',
  'probation',
  'fulltime',
  'parttime',
] as const
export const DAYS = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
] as const

export type TeacherType = (typeof TEACHER_TYPES)[number]
export type TeacherStatus = (typeof TEACHER_STATUSES)[number]
export type TeacherTerm = (typeof TEACHER_TERMS)[number]
export type Day = (typeof DAYS)[number]

export interface TeacherListFilters {
  q?: string
  status?: string
  type?: string
  page: number
  perPage: number
}

export interface TeacherInput {
  name: string
  email?: string | null
  phone: string
  code: string
  type: TeacherType
  status: TeacherStatus
  joinedAt: string
  legacyPayGrade?: string | null
  occupation?: string | null
  address?: string | null
  state?: string | null
  country?: string | null
  dob?: string | null
  gender?: 'male' | 'female' | null
  maritalStatus?: 'single' | 'married' | 'divorced' | 'widowed' | null
  bankNo?: string | null
  bankName?: string | null
  teacherGrade?: string | null
  teacherEducation?: string | null
  teacherDescription?: string | null
  terma: TeacherTerm
  startMonth: string
  probationMonth?: number | null
}

export async function listTeachers(env: Env, filters: TeacherListFilters) {
  const db = createDb(env.DB)
  const conditions = []

  if (filters.status) conditions.push(eq(teachers.status, filters.status as never))
  if (filters.type) conditions.push(eq(teachers.type, filters.type as never))
  if (filters.q?.trim()) {
    const search = `%${filters.q.trim()}%`
    conditions.push(
      or(
        like(users.name, search),
        like(users.email, search),
        like(users.phone, search),
        like(teachers.code, search),
      ),
    )
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined
  const offset = (filters.page - 1) * filters.perPage

  const totalRow = await db
    .select({ count: sql<number>`count(*)` })
    .from(teachers)
    .innerJoin(users, eq(teachers.userId, users.id))
    .where(where)
    .get()

  const rows = await db
    .select({
      id: teachers.id,
      uuid: teachers.uuid,
      code: teachers.code,
      type: teachers.type,
      status: teachers.status,
      legacyPayGrade: teachers.legacyPayGrade,
      joinedAt: teachers.joinedAt,
      name: users.name,
      email: users.email,
      phone: users.phone,
      userStatus: users.status,
      bankNo: teacherProfiles.bankNo,
      bankName: teacherProfiles.bankName,
    })
    .from(teachers)
    .innerJoin(users, eq(teachers.userId, users.id))
    .leftJoin(teacherProfiles, eq(teacherProfiles.teacherId, teachers.id))
    .where(where)
    .orderBy(asc(users.name))
    .limit(filters.perPage)
    .offset(offset)
    .all()

  const teacherIds = rows.map((row) => row.id)
  const studentCounts = new Map<number, number>()
  const terms = new Map<number, string>()

  if (teacherIds.length > 0) {
    const counts = await db
      .select({
        teacherId: students.currentTeacherId,
        count: sql<number>`count(*)`,
      })
      .from(students)
      .where(
        and(
          eq(students.status, 'active'),
          inArray(students.currentTeacherId, teacherIds),
        ),
      )
      .groupBy(students.currentTeacherId)
      .all()

    for (const row of counts) {
      if (row.teacherId) studentCounts.set(row.teacherId, row.count)
    }

    const termRows = await db
      .select({
        teacherId: teacherTerms.teacherId,
        terma: teacherTerms.terma,
        startMonth: teacherTerms.startMonth,
      })
      .from(teacherTerms)
      .where(inArray(teacherTerms.teacherId, teacherIds))
      .orderBy(desc(teacherTerms.startMonth))
      .all()

    for (const row of termRows) {
      if (!terms.has(row.teacherId)) terms.set(row.teacherId, row.terma)
    }
  }

  return {
    items: rows.map((row) => ({
      ...row,
      studentCount: studentCounts.get(row.id) ?? 0,
      terma: terms.get(row.id) ?? null,
    })),
    pagination: {
      page: filters.page,
      perPage: filters.perPage,
      total: totalRow?.count ?? 0,
      totalPages: Math.max(1, Math.ceil((totalRow?.count ?? 0) / filters.perPage)),
    },
  }
}

export async function findTeacherByUuid(env: Env, uuid: string) {
  const db = createDb(env.DB)

  return db
    .select({
      teacherId: teachers.id,
      uuid: teachers.uuid,
      userId: users.id,
      code: teachers.code,
      type: teachers.type,
      status: teachers.status,
      legacyPayGrade: teachers.legacyPayGrade,
      joinedAt: teachers.joinedAt,
      leftAt: teachers.leftAt,
      name: users.name,
      email: users.email,
      phone: users.phone,
      userStatus: users.status,
      userLocale: users.locale,
    })
    .from(teachers)
    .innerJoin(users, eq(teachers.userId, users.id))
    .where(eq(teachers.uuid, uuid))
    .get()
}

export async function getTeacherDetail(env: Env, uuid: string) {
  const db = createDb(env.DB)
  const teacher = await findTeacherByUuid(env, uuid)

  if (!teacher) return null

  const [profile, userProfile, terms, teacherStudents, teacherClasses, recentLessons, recentPayouts, slots, schedules] =
    await Promise.all([
      db
        .select()
        .from(teacherProfiles)
        .where(eq(teacherProfiles.teacherId, teacher.teacherId))
        .get(),
      db
        .select()
        .from(userProfiles)
        .where(eq(userProfiles.userId, teacher.userId))
        .get(),
      db
        .select()
        .from(teacherTerms)
        .where(eq(teacherTerms.teacherId, teacher.teacherId))
        .orderBy(desc(teacherTerms.startMonth))
        .all(),
      db
        .select({
          id: students.id,
          uuid: students.uuid,
          status: students.status,
          mode: students.mode,
          name: users.name,
          phone: users.phone,
          email: users.email,
          creditBalance: sql<number>`coalesce((
            select sum(cl.delta)
            from credit_ledger cl
            where cl.student_id = ${students.id}
          ), 0)`,
        })
        .from(students)
        .innerJoin(users, eq(students.userId, users.id))
        .where(eq(students.currentTeacherId, teacher.teacherId))
        .orderBy(
          sql`case ${students.status} when 'active' then 0 when 'inactive' then 1 when 'waiting' then 2 when 'removed' then 3 else 4 end`,
          sql`lower(${users.name})`,
          asc(users.name),
        )
        .all(),
      db
        .select({
          id: classes.id,
          uuid: classes.uuid,
          status: classes.status,
          moduleName: sql<string | null>`null`,
          studentId: classes.studentId,
        })
        .from(classes)
        .where(eq(classes.teacherId, teacher.teacherId))
        .all(),
      db
        .select({
          id: lessons.id,
          uuid: lessons.uuid,
          date: lessons.date,
          grade: lessons.grade,
          moduleName: lessons.moduleName,
          studentId: lessons.studentId,
          credit: lessons.credit,
        })
        .from(lessons)
        .where(eq(lessons.teacherId, teacher.teacherId))
        .orderBy(desc(lessons.date))
        .limit(5)
        .all(),
      db
        .select({
          id: payouts.id,
          uuid: payouts.uuid,
          periodMonth: payouts.periodMonth,
          amountSen: payouts.amountSen,
          status: payouts.status,
        })
        .from(payouts)
        .where(eq(payouts.teacherId, teacher.teacherId))
        .orderBy(desc(payouts.periodMonth))
        .limit(6)
        .all(),
      db
        .select()
        .from(teacherSlots)
        .where(eq(teacherSlots.teacherId, teacher.teacherId))
        .all(),
      db
        .select({
          id: classSchedules.id,
          uuid: classSchedules.uuid,
          classId: classSchedules.classId,
          classUuid: classes.uuid,
          teacherId: classSchedules.teacherId,
          studentId: classSchedules.studentId,
          studentUuid: students.uuid,
          studentName: users.name,
          day: classSchedules.day,
          startTime: classSchedules.startTime,
          endTime: classSchedules.endTime,
          status: classSchedules.status,
        })
        .from(classSchedules)
        .innerJoin(classes, eq(classSchedules.classId, classes.id))
        .innerJoin(students, eq(classSchedules.studentId, students.id))
        .innerJoin(users, eq(students.userId, users.id))
        .where(eq(classSchedules.teacherId, teacher.teacherId))
        .all(),
    ])

  return {
    ...teacher,
    profile: profile ?? null,
    userProfile: userProfile ?? null,
    terms,
    students: teacherStudents,
    classes: teacherClasses,
    lessons: recentLessons,
    payouts: recentPayouts,
    schedule: {
      slots,
      classSchedules: schedules,
    },
  }
}

async function ensureTeacherRole(env: Env) {
  const db = createDb(env.DB)
  let role = await db.select().from(roles).where(eq(roles.code, 'teacher')).get()

  if (!role) {
    const now = new Date().toISOString()
    await db.insert(roles).values({
      code: 'teacher',
      name: 'Teacher',
      description: 'Teacher access',
      createdAt: now,
      updatedAt: now,
    })
    role = await db.select().from(roles).where(eq(roles.code, 'teacher')).get()
  }

  return role!
}

export async function createTeacher(env: Env, input: TeacherInput, actorId: number) {
  const db = createDb(env.DB)
  const now = new Date().toISOString()
  const teacherUuid = modelUuid('teachers')
  const userUuid = modelUuid('users')

  const existingCode = await db
    .select({ id: teachers.id })
    .from(teachers)
    .where(eq(teachers.code, input.code))
    .get()
  if (existingCode) return { error: 'CODE_EXISTS' as const }

  const existingPhone = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.phone, input.phone))
    .get()
  if (existingPhone) return { error: 'PHONE_EXISTS' as const }

  if (input.email) {
    const existingEmail = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, input.email))
      .get()
    if (existingEmail) return { error: 'EMAIL_EXISTS' as const }
  }

  await db.insert(users).values({
    uuid: userUuid,
    name: input.name,
    phone: input.phone,
    email: input.email || null,
    status: 'active',
    locale: 'ms',
    createdAt: now,
    updatedAt: now,
  })

  const user = await db
    .select()
    .from(users)
    .where(eq(users.uuid, userUuid))
    .get()

  if (!user) throw new Error('User insert failed')

  await db.insert(userProfiles).values({
    userId: user.id,
    occupation: input.occupation || null,
    address: input.address || null,
    state: input.state || null,
    country: input.country || null,
    dob: input.dob || null,
    gender: input.gender || null,
    maritalStatus: input.maritalStatus || null,
    createdAt: now,
    updatedAt: now,
  })

  await db.insert(teachers).values({
    uuid: teacherUuid,
    userId: user.id,
    code: input.code,
    type: input.type,
    status: input.status,
    legacyPayGrade: input.legacyPayGrade || null,
    joinedAt: input.joinedAt,
    createdAt: now,
    updatedAt: now,
  })

  const teacher = await db
    .select()
    .from(teachers)
    .where(eq(teachers.uuid, teacherUuid))
    .get()

  if (!teacher) throw new Error('Teacher insert failed')

  await db.insert(teacherProfiles).values({
    teacherId: teacher.id,
    bankNo: input.bankNo || null,
    bankName: input.bankName || null,
    teacherGrade: input.teacherGrade || null,
    teacherEducation: input.teacherEducation || null,
    teacherDescription: input.teacherDescription || null,
    createdAt: now,
    updatedAt: now,
  })

  await db.insert(teacherTerms).values({
    teacherId: teacher.id,
    terma: input.terma,
    probationMonth: input.probationMonth ?? null,
    startMonth: input.startMonth,
    createdBy: actorId,
    createdAt: now,
  })

  const role = await ensureTeacherRole(env)
  await db.insert(userRoles).values({
    userId: user.id,
    roleId: role.id,
    grantedBy: actorId,
    grantedAt: now,
  })

  return { teacherUuid }
}

export async function updateTeacher(
  env: Env,
  uuid: string,
  input: Partial<TeacherInput>,
  actorId: number,
  canEditCode: boolean,
) {
  const db = createDb(env.DB)
  const teacher = await findTeacherByUuid(env, uuid)

  if (!teacher) return { error: 'NOT_FOUND' as const }
  if (input.code && input.code !== teacher.code && !canEditCode) {
    return { error: 'CODE_FORBIDDEN' as const }
  }

  const now = new Date().toISOString()

  if (
    input.name !== undefined ||
    input.email !== undefined ||
    input.phone !== undefined
  ) {
    await db
      .update(users)
      .set({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.email !== undefined ? { email: input.email || null } : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
        updatedAt: now,
      })
      .where(eq(users.id, teacher.userId))
  }

  await db
    .update(teachers)
    .set({
      ...(input.code !== undefined ? { code: input.code } : {}),
      ...(input.type !== undefined ? { type: input.type } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.legacyPayGrade !== undefined
        ? { legacyPayGrade: input.legacyPayGrade || null }
        : {}),
      ...(input.joinedAt !== undefined ? { joinedAt: input.joinedAt } : {}),
      updatedAt: now,
    })
    .where(eq(teachers.id, teacher.teacherId))

  if (input.status !== undefined && input.status !== 'active') {
    await db
      .update(teacherScoreLinks)
      .set({ revokedAt: now })
      .where(
        and(
          eq(teacherScoreLinks.teacherId, teacher.teacherId),
          isNull(teacherScoreLinks.revokedAt),
        ),
      )
  }

  const userProfileValues = {
    ...(input.occupation !== undefined
      ? { occupation: input.occupation || null }
      : {}),
    ...(input.address !== undefined ? { address: input.address || null } : {}),
    ...(input.state !== undefined ? { state: input.state || null } : {}),
    ...(input.country !== undefined ? { country: input.country || null } : {}),
    ...(input.dob !== undefined ? { dob: input.dob || null } : {}),
    ...(input.gender !== undefined ? { gender: input.gender || null } : {}),
    ...(input.maritalStatus !== undefined
      ? { maritalStatus: input.maritalStatus || null }
      : {}),
    updatedAt: now,
  }

  if (Object.keys(userProfileValues).length > 1) {
    const existingProfile = await db
      .select()
      .from(userProfiles)
      .where(eq(userProfiles.userId, teacher.userId))
      .get()

    if (existingProfile) {
      await db
        .update(userProfiles)
        .set(userProfileValues)
        .where(eq(userProfiles.id, existingProfile.id))
    } else {
      await db.insert(userProfiles).values({
        userId: teacher.userId,
        ...userProfileValues,
        createdAt: now,
      })
    }
  }

  const teacherProfileValues = {
    ...(input.bankNo !== undefined ? { bankNo: input.bankNo || null } : {}),
    ...(input.bankName !== undefined ? { bankName: input.bankName || null } : {}),
    ...(input.teacherGrade !== undefined
      ? { teacherGrade: input.teacherGrade || null }
      : {}),
    ...(input.teacherEducation !== undefined
      ? { teacherEducation: input.teacherEducation || null }
      : {}),
    ...(input.teacherDescription !== undefined
      ? { teacherDescription: input.teacherDescription || null }
      : {}),
    updatedAt: now,
  }

  if (Object.keys(teacherProfileValues).length > 1) {
    const existingProfile = await db
      .select()
      .from(teacherProfiles)
      .where(eq(teacherProfiles.teacherId, teacher.teacherId))
      .get()

    if (existingProfile) {
      await db
        .update(teacherProfiles)
        .set(teacherProfileValues)
        .where(eq(teacherProfiles.id, existingProfile.id))
    } else {
      await db.insert(teacherProfiles).values({
        teacherId: teacher.teacherId,
        ...teacherProfileValues,
        createdAt: now,
      })
    }
  }

  if (input.terma && input.startMonth) {
    await db
      .insert(teacherTerms)
      .values({
        teacherId: teacher.teacherId,
        terma: input.terma,
        probationMonth: input.probationMonth ?? null,
        startMonth: input.startMonth,
        createdBy: actorId,
        createdAt: now,
      })
      .onConflictDoUpdate({
        target: [teacherTerms.teacherId, teacherTerms.startMonth],
        set: {
          terma: input.terma,
          probationMonth: input.probationMonth ?? null,
        },
      })
  }

  return { teacherUuid: uuid }
}

export async function setTeacherStatus(env: Env, uuid: string, status: TeacherStatus) {
  const db = createDb(env.DB)
  const teacher = await findTeacherByUuid(env, uuid)

  if (!teacher) return { error: 'NOT_FOUND' as const }

  await db
    .update(teachers)
    .set({
      status,
      leftAt: status === 'terminated' ? new Date().toISOString() : teacher.leftAt,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(teachers.id, teacher.teacherId))

  if (status !== 'active') {
    await db
      .update(teacherScoreLinks)
      .set({ revokedAt: new Date().toISOString() })
      .where(
        and(
          eq(teacherScoreLinks.teacherId, teacher.teacherId),
          isNull(teacherScoreLinks.revokedAt),
        ),
      )
  }

  return { ok: true as const }
}

export async function addTeacherTerm(
  env: Env,
  uuid: string,
  input: { terma: TeacherTerm; startMonth: string; probationMonth?: number | null },
  actorId: number,
) {
  const db = createDb(env.DB)
  const teacher = await findTeacherByUuid(env, uuid)

  if (!teacher) return { error: 'NOT_FOUND' as const }

  const now = new Date().toISOString()

  await db
    .insert(teacherTerms)
    .values({
      teacherId: teacher.teacherId,
      terma: input.terma,
      probationMonth: input.probationMonth ?? null,
      startMonth: input.startMonth,
      createdBy: actorId,
      createdAt: now,
    })
    .onConflictDoUpdate({
      target: [teacherTerms.teacherId, teacherTerms.startMonth],
      set: {
        terma: input.terma,
        probationMonth: input.probationMonth ?? null,
      },
    })

  return { ok: true as const }
}

export async function updateTeacherSlot(
  env: Env,
  uuid: string,
  day: Day,
  startTime: string,
  status: 'available' | 'blocked',
) {
  const db = createDb(env.DB)
  const teacher = await findTeacherByUuid(env, uuid)

  if (!teacher) return { error: 'NOT_FOUND' as const }

  const now = new Date().toISOString()

  await db
    .insert(teacherSlots)
    .values({
      teacherId: teacher.teacherId,
      day,
      startTime,
      status,
      active: status === 'available',
      createdAt: now,
    })
    .onConflictDoUpdate({
      target: [teacherSlots.teacherId, teacherSlots.day, teacherSlots.startTime],
      set: {
        status,
        active: status === 'available',
      },
    })

  return { ok: true as const }
}

export async function createTeacherInvite(env: Env, uuid: string, actorId: number) {
  const db = createDb(env.DB)
  const teacher = await findTeacherByUuid(env, uuid)

  if (!teacher) return { error: 'NOT_FOUND' as const }
  if (!teacher.email) return { error: 'EMAIL_REQUIRED' as const }

  const token = randomToken(32)
  const tokenHash = await sha256Hex(token)
  const now = new Date()
  const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)

  await db.insert(userInvites).values({
    userId: teacher.userId,
    tokenHash,
    expiresAt: expiresAt.toISOString(),
    createdBy: actorId,
    createdAt: now.toISOString(),
  })

  return {
    token,
    expiresAt: expiresAt.toISOString(),
    url: `/accept-invite?token=${encodeURIComponent(token)}`,
  }
}
