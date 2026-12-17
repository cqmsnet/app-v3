import { and, asc, desc, eq, like, or, sql } from 'drizzle-orm'
import {
  classes,
  createDb,
  creditLedger,
  invoices,
  lessons,
  modules,
  packages,
  roles,
  studentPackages,
  studentProfiles,
  students,
  studentStatusEvents,
  teachers,
  userProfiles,
  userRoles,
  users,
} from '@cqms/db'
import type { Env } from '../types'
import { modelUuid } from '@cqms/shared'
import {
  changeInvoicePackage,
  currentPeriodMonthKualaLumpur,
  ensureCurrentMonthInvoiceForStudent,
} from './invoices'

export const STUDENT_STATUSES = [
  'active',
  'inactive',
  'removed',
  'waiting',
] as const
export const STUDENT_MODES = ['kbo', 'kbi', 'kbb'] as const

export type StudentStatus = (typeof STUDENT_STATUSES)[number]
export type StudentMode = (typeof STUDENT_MODES)[number]

export interface StudentListFilters {
  q?: string
  status?: string
  mode?: string
  teacherUuid?: string
  page: number
  perPage: number
}

export interface StudentInput {
  name: string
  email?: string | null
  phone: string
  intake: string
  mode?: StudentMode
  teacherUuid?: string | null
  currentPackageCode?: string | null
  defaultPackageCode?: string | null
  occupation?: string | null
  address?: string | null
  state?: string | null
  country?: string | null
  dob?: string | null
  gender?: 'male' | 'female' | null
  maritalStatus?: 'single' | 'married' | 'divorced' | 'widowed' | null
  joinReason?: string | null
  goal?: string | null
  prevExperience?: string | null
  tag?: string | null
}

export async function listStudents(env: Env, filters: StudentListFilters) {
  const db = createDb(env.DB)
  const conditions = []

  if (filters.status) conditions.push(eq(students.status, filters.status as never))
  if (filters.mode) conditions.push(eq(students.mode, filters.mode as never))

  if (filters.q?.trim()) {
    const search = `%${filters.q.trim()}%`
    conditions.push(
      or(
        like(users.name, search),
        like(users.email, search),
        like(users.phone, search),
      ),
    )
  }

  if (filters.teacherUuid) {
    const teacher = await db
      .select({ id: teachers.id })
      .from(teachers)
      .where(eq(teachers.uuid, filters.teacherUuid))
      .get()
    if (teacher) conditions.push(eq(students.currentTeacherId, teacher.id))
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined
  const offset = (filters.page - 1) * filters.perPage

  const totalRow = await db
    .select({ count: sql<number>`count(*)` })
    .from(students)
    .innerJoin(users, eq(students.userId, users.id))
    .where(where)
    .get()

  const rows = await db
    .select({
      id: students.id,
      uuid: students.uuid,
      status: students.status,
      mode: students.mode,
      intake: students.intake,
      currentTeacherId: students.currentTeacherId,
      teacherCode: teachers.code,
      name: users.name,
      email: users.email,
      phone: users.phone,
      userStatus: users.status,
    })
    .from(students)
    .innerJoin(users, eq(students.userId, users.id))
    .leftJoin(teachers, eq(students.currentTeacherId, teachers.id))
    .where(where)
    .orderBy(asc(users.name))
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

export async function findStudentByUuid(env: Env, uuid: string) {
  const db = createDb(env.DB)

  return db
    .select({
      studentId: students.id,
      uuid: students.uuid,
      userId: users.id,
      status: students.status,
      mode: students.mode,
      intake: students.intake,
      currentTeacherId: students.currentTeacherId,
      currentPackageId: students.currentPackageId,
      defaultPackageId: students.defaultPackageId,
      currentModule: students.currentModule,
      currentPage: students.currentPage,
      name: users.name,
      email: users.email,
      phone: users.phone,
      userStatus: users.status,
      userLocale: users.locale,
      teacherCode: teachers.code,
      teacherUuid: teachers.uuid,
      updatedAt: students.updatedAt,
    })
    .from(students)
    .innerJoin(users, eq(students.userId, users.id))
    .leftJoin(teachers, eq(students.currentTeacherId, teachers.id))
    .where(eq(students.uuid, uuid))
    .get()
}

export async function getStudentDetail(
  env: Env,
  uuid: string,
  actorId = 0,
) {
  const db = createDb(env.DB)
  const student = await findStudentByUuid(env, uuid)

  if (!student) return null

  const [
    profile,
    userProfile,
    currentPackage,
    defaultPackage,
    studentClassRows,
    recentLessons,
    studentInvoices,
    statusEvents,
    packageHistory,
    balanceRow,
    creditEntries,
  ] = await Promise.all([
    db
      .select()
      .from(studentProfiles)
      .where(eq(studentProfiles.studentId, student.studentId))
      .get(),
    db
      .select()
      .from(userProfiles)
      .where(eq(userProfiles.userId, student.userId))
      .get(),
    student.currentPackageId
      ? db
          .select()
          .from(packages)
          .where(eq(packages.id, student.currentPackageId))
          .get()
      : Promise.resolve(null),
    student.defaultPackageId
      ? db
          .select()
          .from(packages)
          .where(eq(packages.id, student.defaultPackageId))
          .get()
      : Promise.resolve(null),
    db
      .select({
        id: classes.id,
        uuid: classes.uuid,
        status: classes.status,
        startedAt: classes.startedAt,
        moduleName: modules.name,
        chapter: modules.chapter,
      })
      .from(classes)
      .leftJoin(modules, eq(classes.moduleId, modules.id))
      .where(eq(classes.studentId, student.studentId))
      .orderBy(desc(classes.startedAt))
      .all(),
    db
      .select({
        id: lessons.id,
        uuid: lessons.uuid,
        date: lessons.date,
        grade: lessons.grade,
        moduleName: lessons.moduleName,
        chapter: lessons.chapter,
        credit: lessons.credit,
        attended: lessons.attended,
      })
      .from(lessons)
      .where(eq(lessons.studentId, student.studentId))
      .orderBy(desc(lessons.date))
      .limit(8)
      .all(),
    db
      .select({
        id: invoices.id,
        uuid: invoices.uuid,
        periodMonth: invoices.periodMonth,
        packageId: invoices.packageId,
        packageCode: invoices.packageCode,
        packageName: packages.name,
        amountSen: invoices.amountSen,
        status: invoices.status,
        updatedAt: invoices.updatedAt,
      })
      .from(invoices)
      .leftJoin(packages, eq(packages.id, invoices.packageId))
      .where(eq(invoices.studentId, student.studentId))
      .orderBy(desc(invoices.periodMonth))
      .limit(8)
      .all(),
    db
      .select()
      .from(studentStatusEvents)
      .where(eq(studentStatusEvents.studentId, student.studentId))
      .orderBy(desc(studentStatusEvents.effectiveDate))
      .all(),
    db
      .select()
      .from(studentPackages)
      .where(eq(studentPackages.studentId, student.studentId))
      .orderBy(desc(studentPackages.startMonth))
      .all(),
    db
      .select({ balance: sql<number>`COALESCE(SUM(delta), 0)` })
      .from(creditLedger)
      .where(eq(creditLedger.studentId, student.studentId))
      .get(),
    db
      .select()
      .from(creditLedger)
      .where(eq(creditLedger.studentId, student.studentId))
      .orderBy(desc(creditLedger.createdAt))
      .limit(20)
      .all(),
  ])

  const currentMonth = currentPeriodMonthKualaLumpur()
  const refreshInvoices = async () => {
    const refreshed = await db
      .select({
        id: invoices.id,
        uuid: invoices.uuid,
        periodMonth: invoices.periodMonth,
        packageId: invoices.packageId,
        packageCode: invoices.packageCode,
        packageName: packages.name,
        amountSen: invoices.amountSen,
        status: invoices.status,
        updatedAt: invoices.updatedAt,
      })
      .from(invoices)
      .leftJoin(packages, eq(packages.id, invoices.packageId))
      .where(eq(invoices.studentId, student.studentId))
      .orderBy(desc(invoices.periodMonth))
      .limit(8)
      .all()
    studentInvoices.length = 0
    studentInvoices.push(...refreshed)
  }

  const currentMonthInvoice = studentInvoices.find(
    (invoice) => invoice.periodMonth === currentMonth,
  )
  if (
    currentMonthInvoice &&
    currentPackage &&
    student.currentPackageId === currentPackage.id &&
    currentMonthInvoice.packageId !== student.currentPackageId &&
    !['paid', 'void'].includes(currentMonthInvoice.status) &&
    new Date(student.updatedAt).getTime() >
      new Date(currentMonthInvoice.updatedAt).getTime()
  ) {
    try {
      const synced = await changeInvoicePackage(
        env,
        currentMonthInvoice.uuid,
        currentPackage.code,
      )
      if (!('error' in synced)) {
        await refreshInvoices()
      }
    } catch (error) {
      console.error(
        JSON.stringify({
          level: 'error',
          message: 'Invoice sync failed on student detail',
          studentUuid: uuid,
          error: error instanceof Error ? error.message : String(error),
        }),
      )
    }
  }

  const hasCurrentMonthInvoice = studentInvoices.some(
    (invoice) => invoice.periodMonth === currentMonth,
  )
  if (
    !hasCurrentMonthInvoice &&
    student.status === 'active' &&
    (student.currentPackageId || student.defaultPackageId)
  ) {
    try {
      const ensured = await ensureCurrentMonthInvoiceForStudent(
        env,
        uuid,
        actorId,
      )
      if (!ensured.skipped) {
        await refreshInvoices()
      }
    } catch (error) {
      console.error(
        JSON.stringify({
          level: 'error',
          message: 'Self-heal invoice generation failed on student detail',
          studentUuid: uuid,
          error: error instanceof Error ? error.message : String(error),
        }),
      )
    }
  }

  return {
    ...student,
    profile: profile ?? null,
    userProfile: userProfile ?? null,
    currentPackage: currentPackage ?? null,
    defaultPackage: defaultPackage ?? null,
    classes: studentClassRows,
    lessons: recentLessons,
    invoices: studentInvoices,
    statusEvents,
    packageHistory,
    creditBalance: balanceRow?.balance ?? 0,
    creditEntries,
  }
}

async function ensureStudentRole(env: Env) {
  const db = createDb(env.DB)
  let role = await db.select().from(roles).where(eq(roles.code, 'student')).get()

  if (!role) {
    const now = new Date().toISOString()
    await db.insert(roles).values({
      code: 'student',
      name: 'Student',
      description: 'Student access',
      createdAt: now,
      updatedAt: now,
    })
    role = await db.select().from(roles).where(eq(roles.code, 'student')).get()
  }

  return role!
}

export async function getStudentOptions(env: Env) {
  const db = createDb(env.DB)

  const [teacherRows, packageRows, moduleRows] = await Promise.all([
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
    db
      .select()
      .from(packages)
      .where(eq(packages.status, 'active'))
      .orderBy(asc(packages.sort), asc(packages.name))
      .all(),
    db.select().from(modules).orderBy(asc(modules.name)).all(),
  ])

  return {
    teachers: teacherRows,
    packages: packageRows,
    modules: moduleRows,
  }
}

export async function createStudent(
  env: Env,
  input: StudentInput,
  actorId: number,
) {
  const db = createDb(env.DB)
  const now = new Date().toISOString()
  const userUuid = modelUuid('users')
  const studentUuid = modelUuid('students')

  if (input.email) {
    const email = input.email.trim().toLowerCase()
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .get()
    if (existing) return { error: 'EMAIL_EXISTS' as const }
  }

  const teacher = input.teacherUuid
    ? await db
        .select()
        .from(teachers)
        .where(eq(teachers.uuid, input.teacherUuid))
        .get()
    : null

  const currentPackage = input.currentPackageCode
    ? await db
        .select()
        .from(packages)
        .where(eq(packages.code, input.currentPackageCode))
        .get()
    : null

  const defaultPackage = input.defaultPackageCode
    ? await db
        .select()
        .from(packages)
        .where(eq(packages.code, input.defaultPackageCode))
        .get()
    : currentPackage

  const mode = input.mode ?? currentPackage?.mode ?? 'kbo'
  const intakeDate = input.intake

  await db.insert(users).values({
    uuid: userUuid,
    name: input.name,
    phone: input.phone,
    email: input.email?.trim().toLowerCase() || null,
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
  if (!user) throw new Error('Student user insert failed')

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

  await db.insert(students).values({
    uuid: studentUuid,
    userId: user.id,
    status: 'active',
    mode,
    intake: intakeDate,
    currentTeacherId: teacher?.id ?? null,
    currentPackageId: currentPackage?.id ?? null,
    defaultPackageId: defaultPackage?.id ?? null,
    createdAt: now,
    updatedAt: now,
  })

  const student = await db
    .select()
    .from(students)
    .where(eq(students.uuid, studentUuid))
    .get()
  if (!student) throw new Error('Student insert failed')

  await db.insert(studentProfiles).values({
    studentId: student.id,
    joinReason: input.joinReason || null,
    goal: input.goal || null,
    prevExperience: input.prevExperience || null,
    tag: input.tag || null,
    createdAt: now,
    updatedAt: now,
  })

  if (currentPackage) {
    await db
      .insert(studentPackages)
      .values({
        studentId: student.id,
        packageId: currentPackage.id,
        startMonth: intakeDate.slice(0, 7),
        isDefault: true,
        createdAt: now,
      })
      .onConflictDoNothing()

    await db.insert(creditLedger).values({
      studentId: student.id,
      delta: currentPackage.credit,
      reason: 'monthly_grant',
      refType: 'package',
      refId: currentPackage.code,
      periodMonth: intakeDate.slice(0, 7),
      note: 'Initial registration credit',
      idempotencyKey: `credit-grant-${studentUuid}-${intakeDate.slice(0, 7)}`,
      createdBy: actorId,
      createdAt: now,
    })
  }

  if (teacher) {
    await db.insert(classes).values({
      uuid: modelUuid('classes'),
      studentId: student.id,
      teacherId: teacher.id,
      moduleId: null,
      status: 'active',
      startedAt: intakeDate,
      createdAt: now,
      updatedAt: now,
    })
  }

  const role = await ensureStudentRole(env)
  await db
    .insert(userRoles)
    .values({
      userId: user.id,
      roleId: role.id,
      grantedBy: actorId,
      grantedAt: now,
    })
    .onConflictDoNothing()

  await db.insert(studentStatusEvents).values({
    studentId: student.id,
    status: 'active',
    effectiveDate: intakeDate,
    reason: 'Student registered',
    createdBy: actorId,
    createdAt: now,
  })

  try {
    await ensureCurrentMonthInvoiceForStudent(env, studentUuid, actorId)
  } catch (error) {
    console.error(
      JSON.stringify({
        level: 'error',
        message: 'Auto invoice generation failed on student create',
        studentUuid,
        error: error instanceof Error ? error.message : String(error),
      }),
    )
  }

  return { studentUuid }
}

export async function updateStudent(
  env: Env,
  uuid: string,
  input: Partial<StudentInput>,
  actorId: number,
) {
  const db = createDb(env.DB)
  const student = await findStudentByUuid(env, uuid)

  if (!student) return { error: 'NOT_FOUND' as const }

  const now = new Date().toISOString()

  await db
    .update(users)
    .set({
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.email !== undefined
        ? { email: input.email?.trim().toLowerCase() || null }
        : {}),
      ...(input.phone !== undefined ? { phone: input.phone } : {}),
      updatedAt: now,
    })
    .where(eq(users.id, student.userId))

  let teacherId = student.currentTeacherId
  if (input.teacherUuid !== undefined) {
    const teacher = input.teacherUuid
      ? await db
          .select()
          .from(teachers)
          .where(eq(teachers.uuid, input.teacherUuid))
          .get()
      : null
    teacherId = teacher?.id ?? null
  }

  let currentPackageId = student.currentPackageId
  let defaultPackageId = student.defaultPackageId
  let mode = student.mode

  if (input.currentPackageCode !== undefined) {
    const pkg = input.currentPackageCode
      ? await db
          .select()
          .from(packages)
          .where(eq(packages.code, input.currentPackageCode))
          .get()
      : null
    currentPackageId = pkg?.id ?? null
    if (pkg && input.mode === undefined) mode = pkg.mode
  }

  if (input.defaultPackageCode !== undefined) {
    const pkg = input.defaultPackageCode
      ? await db
          .select()
          .from(packages)
          .where(eq(packages.code, input.defaultPackageCode))
          .get()
      : null
    defaultPackageId = pkg?.id ?? null
  }

  await db
    .update(students)
    .set({
      ...(input.intake !== undefined ? { intake: input.intake } : {}),
      ...(input.mode !== undefined ? { mode: input.mode } : { mode }),
      currentTeacherId: teacherId,
      currentPackageId,
      defaultPackageId,
      updatedAt: now,
    })
    .where(eq(students.id, student.studentId))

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
    const existing = await db
      .select()
      .from(userProfiles)
      .where(eq(userProfiles.userId, student.userId))
      .get()

    if (existing) {
      await db
        .update(userProfiles)
        .set(userProfileValues)
        .where(eq(userProfiles.id, existing.id))
    } else {
      await db.insert(userProfiles).values({
        userId: student.userId,
        ...userProfileValues,
        createdAt: now,
      })
    }
  }

  const studentProfileValues = {
    ...(input.joinReason !== undefined
      ? { joinReason: input.joinReason || null }
      : {}),
    ...(input.goal !== undefined ? { goal: input.goal || null } : {}),
    ...(input.prevExperience !== undefined
      ? { prevExperience: input.prevExperience || null }
      : {}),
    ...(input.tag !== undefined ? { tag: input.tag || null } : {}),
    updatedAt: now,
  }

  if (Object.keys(studentProfileValues).length > 1) {
    const existing = await db
      .select()
      .from(studentProfiles)
      .where(eq(studentProfiles.studentId, student.studentId))
      .get()

    if (existing) {
      await db
        .update(studentProfiles)
        .set(studentProfileValues)
        .where(eq(studentProfiles.id, existing.id))
    } else {
      await db.insert(studentProfiles).values({
        studentId: student.studentId,
        ...studentProfileValues,
        createdAt: now,
      })
    }
  }

  if (input.currentPackageCode !== undefined && currentPackageId !== null) {
    try {
      const pkg = await db
        .select({ code: packages.code })
        .from(packages)
        .where(eq(packages.id, currentPackageId))
        .get()
      const periodMonth = currentPeriodMonthKualaLumpur()
      const existingInvoice = await db
        .select({ uuid: invoices.uuid, packageId: invoices.packageId })
        .from(invoices)
        .where(
          and(
            eq(invoices.studentId, student.studentId),
            eq(invoices.periodMonth, periodMonth),
          ),
        )
        .get()

      if (
        pkg &&
        existingInvoice &&
        existingInvoice.packageId !== currentPackageId
      ) {
        await changeInvoicePackage(env, existingInvoice.uuid, pkg.code)
      }
    } catch (error) {
      console.error(
        JSON.stringify({
          level: 'error',
          message: 'Invoice package sync failed on student update',
          studentUuid: uuid,
          error: error instanceof Error ? error.message : String(error),
        }),
      )
    }
  }

  try {
    await ensureCurrentMonthInvoiceForStudent(env, uuid, actorId)
  } catch (error) {
    console.error(
      JSON.stringify({
        level: 'error',
        message: 'Auto invoice generation failed on student update',
        studentUuid: uuid,
        error: error instanceof Error ? error.message : String(error),
      }),
    )
  }

  return { studentUuid: uuid }
}

export async function setStudentStatus(
  env: Env,
  uuid: string,
  status: StudentStatus,
  reason?: string | null,
  effectiveDate?: string,
) {
  const db = createDb(env.DB)
  const student = await findStudentByUuid(env, uuid)

  if (!student) return { error: 'NOT_FOUND' as const }

  const now = new Date().toISOString()
  const date = effectiveDate ?? now.slice(0, 10)

  await db
    .update(students)
    .set({ status, updatedAt: now })
    .where(eq(students.id, student.studentId))

  await db.insert(studentStatusEvents).values({
    studentId: student.studentId,
    status,
    effectiveDate: date,
    reason: reason || null,
    createdAt: now,
  })

  return { ok: true as const }
}
