import {
  and,
  asc,
  desc,
  eq,
  gte,
  inArray,
  like,
  lte,
  or,
  sql,
} from 'drizzle-orm'
import {
  classes,
  creditLedger,
  createDb,
  lessons,
  packages,
  students,
  studentStatusEvents,
  teachers,
  users,
} from '@cqms/db'
import type { Env } from '../types'

export const CREDIT_REASONS = [
  'monthly_grant',
  'lesson_attended',
  'carry_forward',
  'carry_forward_expired',
  'manual_adjustment',
  'burn',
  'migration_opening',
  'reversal',
] as const

export type CreditReason = (typeof CREDIT_REASONS)[number]

export interface CreditLedgerFilters {
  studentUuid?: string
  month?: string
  reason?: string
  q?: string
  page: number
  perPage: number
}

export interface CreditEntryInput {
  studentId: number
  delta: number
  reason: CreditReason
  refType?: string | null
  refId?: string | null
  periodMonth: string
  note?: string | null
  idempotencyKey: string
  createdBy?: number | null
}

async function findStudent(env: Env, studentUuid: string) {
  const db = createDb(env.DB)
  return db
    .select({
      id: students.id,
      uuid: students.uuid,
      name: users.name,
      status: students.status,
      mode: students.mode,
      currentPackageId: students.currentPackageId,
      defaultPackageId: students.defaultPackageId,
    })
    .from(students)
    .innerJoin(users, eq(students.userId, users.id))
    .where(eq(students.uuid, studentUuid))
    .get()
}

async function sumCredits(
  env: Env,
  studentId: number,
  throughMonth?: string,
) {
  const db = createDb(env.DB)
  const where = throughMonth
    ? and(
        eq(creditLedger.studentId, studentId),
        lte(creditLedger.periodMonth, throughMonth),
      )
    : eq(creditLedger.studentId, studentId)

  const row = await db
    .select({ balance: sql<number>`coalesce(sum(${creditLedger.delta}), 0)` })
    .from(creditLedger)
    .where(where)
    .get()

  return Number(row?.balance ?? 0)
}

export async function appendCreditEntry(env: Env, input: CreditEntryInput) {
  const db = createDb(env.DB)
  const existing = await db
    .select()
    .from(creditLedger)
    .where(eq(creditLedger.idempotencyKey, input.idempotencyKey))
    .get()

  if (existing) return { entry: existing, created: false as const }

  await db.insert(creditLedger).values({
    studentId: input.studentId,
    delta: input.delta,
    reason: input.reason,
    refType: input.refType ?? null,
    refId: input.refId ?? null,
    periodMonth: input.periodMonth,
    note: input.note ?? null,
    idempotencyKey: input.idempotencyKey,
    createdBy: input.createdBy ?? null,
    createdAt: new Date().toISOString(),
  })

  const entry = await db
    .select()
    .from(creditLedger)
    .where(eq(creditLedger.idempotencyKey, input.idempotencyKey))
    .get()

  return { entry: entry!, created: true as const }
}

export async function listCreditLedger(
  env: Env,
  filters: CreditLedgerFilters,
) {
  const db = createDb(env.DB)
  const conditions = []

  let studentId: number | null = null
  if (filters.studentUuid) {
    const student = await findStudent(env, filters.studentUuid)
    if (!student) return { error: 'STUDENT_NOT_FOUND' as const }
    studentId = student.id
    conditions.push(eq(creditLedger.studentId, student.id))
  }

  if (filters.month) {
    conditions.push(eq(creditLedger.periodMonth, filters.month))
  }
  if (filters.reason) {
    conditions.push(eq(creditLedger.reason, filters.reason as never))
  }
  if (filters.q?.trim()) {
    const search = `%${filters.q.trim()}%`
    conditions.push(or(like(users.name, search), like(users.phone, search))!)
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined
  const offset = (filters.page - 1) * filters.perPage

  const totalRow = await db
    .select({ count: sql<number>`count(*)` })
    .from(creditLedger)
    .innerJoin(students, eq(creditLedger.studentId, students.id))
    .innerJoin(users, eq(students.userId, users.id))
    .where(where)
    .get()

  const rows = await db
    .select({
      id: creditLedger.id,
      studentUuid: students.uuid,
      studentName: users.name,
      delta: creditLedger.delta,
      reason: creditLedger.reason,
      refType: creditLedger.refType,
      refId: creditLedger.refId,
      periodMonth: creditLedger.periodMonth,
      note: creditLedger.note,
      idempotencyKey: creditLedger.idempotencyKey,
      createdAt: creditLedger.createdAt,
    })
    .from(creditLedger)
    .innerJoin(students, eq(creditLedger.studentId, students.id))
    .innerJoin(users, eq(students.userId, users.id))
    .where(where)
    .orderBy(desc(creditLedger.createdAt), desc(creditLedger.id))
    .limit(filters.perPage)
    .offset(offset)
    .all()

  const balance = studentId != null ? await sumCredits(env, studentId) : null

  return {
    items: rows,
    balance,
    pagination: {
      page: filters.page,
      perPage: filters.perPage,
      total: totalRow?.count ?? 0,
      totalPages: Math.max(1, Math.ceil((totalRow?.count ?? 0) / filters.perPage)),
    },
  }
}

export async function getCreditAccount(env: Env, studentUuid: string) {
  const db = createDb(env.DB)
  const student = await findStudent(env, studentUuid)

  if (!student) return { error: 'STUDENT_NOT_FOUND' as const }

  const [balance, byReason, recent] = await Promise.all([
    sumCredits(env, student.id),
    db
      .select({
        reason: creditLedger.reason,
        count: sql<number>`count(*)`,
        delta: sql<number>`coalesce(sum(${creditLedger.delta}), 0)`,
      })
      .from(creditLedger)
      .where(eq(creditLedger.studentId, student.id))
      .groupBy(creditLedger.reason)
      .all(),
    db
      .select()
      .from(creditLedger)
      .where(eq(creditLedger.studentId, student.id))
      .orderBy(desc(creditLedger.createdAt), desc(creditLedger.id))
      .limit(20)
      .all(),
  ])

  return {
    student,
    balance,
    byReason: byReason.map((row) => ({
      ...row,
      delta: Number(row.delta),
    })),
    recent,
  }
}

export async function manualAdjustment(
  env: Env,
  input: {
    studentUuid: string
    delta: number
    periodMonth: string
    note: string
    refId?: string | null
    idempotencyKey?: string | null
  },
  actorId: number,
) {
  if (input.delta === 0) return { error: 'INVALID_DELTA' as const }

  const student = await findStudent(env, input.studentUuid)
  if (!student) return { error: 'STUDENT_NOT_FOUND' as const }

  const result = await appendCreditEntry(env, {
    studentId: student.id,
    delta: input.delta,
    reason: 'manual_adjustment',
    refType: 'manual',
    refId: input.refId ?? null,
    periodMonth: input.periodMonth,
    note: input.note,
    idempotencyKey:
      input.idempotencyKey ||
      `manual-${student.uuid}-${input.periodMonth}-${crypto.randomUUID()}`,
    createdBy: actorId,
  })

  return { entryId: result.entry.id, created: result.created }
}

export async function burnCredit(
  env: Env,
  input: {
    studentUuid: string
    amount: number
    periodMonth: string
    note: string
  },
  actorId: number,
) {
  if (input.amount <= 0) return { error: 'INVALID_AMOUNT' as const }

  const student = await findStudent(env, input.studentUuid)
  if (!student) return { error: 'STUDENT_NOT_FOUND' as const }

  const result = await appendCreditEntry(env, {
    studentId: student.id,
    delta: -input.amount,
    reason: 'burn',
    refType: 'manual',
    periodMonth: input.periodMonth,
    note: input.note,
    idempotencyKey: `burn-${student.uuid}-${input.periodMonth}-${crypto.randomUUID()}`,
    createdBy: actorId,
  })

  return { entryId: result.entry.id, created: result.created }
}

export async function reverseCreditEntry(
  env: Env,
  entryId: number,
  note: string,
  actorId: number,
) {
  const db = createDb(env.DB)
  const original = await db
    .select()
    .from(creditLedger)
    .where(eq(creditLedger.id, entryId))
    .get()

  if (!original) return { error: 'NOT_FOUND' as const }
  if (original.reason === 'reversal') {
    return { error: 'ALREADY_REVERSAL' as const }
  }

  const result = await appendCreditEntry(env, {
    studentId: original.studentId,
    delta: -original.delta,
    reason: 'reversal',
    refType: 'credit_ledger',
    refId: String(original.id),
    periodMonth: original.periodMonth,
    note,
    idempotencyKey: `credit-reversal-${original.id}`,
    createdBy: actorId,
  })

  return { entryId: result.entry.id, created: result.created }
}

export async function adjustLessonCredit(
  env: Env,
  input: {
    lessonUuid: string
    studentId: number
    periodMonth: string
    credit: number
    attended: boolean
    actorId: number
    note?: string
  },
) {
  const db = createDb(env.DB)
  const currentRow = await db
    .select({
      net: sql<number>`coalesce(sum(${creditLedger.delta}), 0)`,
    })
    .from(creditLedger)
    .where(
      and(
        eq(creditLedger.refType, 'lesson'),
        eq(creditLedger.refId, input.lessonUuid),
      ),
    )
    .get()

  const existingCountRow = await db
    .select({ count: sql<number>`count(*)` })
    .from(creditLedger)
    .where(
      and(
        eq(creditLedger.refType, 'lesson'),
        eq(creditLedger.refId, input.lessonUuid),
      ),
    )
    .get()
  const transitionIndex = Number(existingCountRow?.count ?? 0)

  const currentNet = Number(currentRow?.net ?? 0)
  const targetNet = input.attended ? -input.credit : 0
  const delta = targetNet - currentNet

  if (delta === 0) return { ok: true as const, skipped: true, delta: 0 }

  await appendCreditEntry(env, {
    studentId: input.studentId,
    delta,
    reason: delta < 0 ? 'lesson_attended' : 'reversal',
    refType: 'lesson',
    refId: input.lessonUuid,
    periodMonth: input.periodMonth,
    note:
      input.note ??
      (delta < 0
        ? 'Lesson credit deduction'
        : 'Lesson credit adjustment'),
    idempotencyKey: `lesson-credit-${input.lessonUuid}-${transitionIndex}-${targetNet}-${currentNet}`,
    createdBy: input.actorId,
  })

  return { ok: true as const, skipped: false, delta }
}

export async function runMonthlyGrant(
  env: Env,
  input: {
    periodMonth: string
    studentUuids?: string[]
  },
  actorId: number,
) {
  const db = createDb(env.DB)
  const conditions = [eq(students.status, 'active')]
  if (input.studentUuids && input.studentUuids.length > 0) {
    conditions.push(inArray(students.uuid, input.studentUuids))
  }

  const studentRows = await db
    .select({
      id: students.id,
      uuid: students.uuid,
      name: users.name,
      currentPackageId: students.currentPackageId,
      defaultPackageId: students.defaultPackageId,
    })
    .from(students)
    .innerJoin(users, eq(students.userId, users.id))
    .where(and(...conditions))
    .all()

  const packageIds = [
    ...new Set(
      studentRows
        .map((row) => row.currentPackageId ?? row.defaultPackageId)
        .filter((id): id is number => id != null),
    ),
  ]

  const packageRows = packageIds.length
    ? await db
        .select()
        .from(packages)
        .where(inArray(packages.id, packageIds))
        .all()
    : []
  const packageMap = new Map(packageRows.map((row) => [row.id, row]))

  let granted = 0
  let skippedExisting = 0
  let skippedNoPackage = 0
  let skippedZero = 0

  for (const student of studentRows) {
    const packageId = student.currentPackageId ?? student.defaultPackageId
    if (!packageId) {
      skippedNoPackage += 1
      continue
    }

    const pkg = packageMap.get(packageId)
    if (!pkg) {
      skippedNoPackage += 1
      continue
    }

    if (pkg.credit <= 0) {
      skippedZero += 1
      continue
    }

    const result = await appendCreditEntry(env, {
      studentId: student.id,
      delta: pkg.credit,
      reason: 'monthly_grant',
      refType: 'package',
      refId: pkg.code,
      periodMonth: input.periodMonth,
      note: `Monthly grant · ${pkg.name}`,
      idempotencyKey: `credit-grant-${student.uuid}-${input.periodMonth}`,
      createdBy: actorId,
    })

    if (result.created) granted += 1
    else skippedExisting += 1
  }

  return {
    periodMonth: input.periodMonth,
    totalStudents: studentRows.length,
    granted,
    skippedExisting,
    skippedNoPackage,
    skippedZero,
  }
}

function nextMonth(month: string) {
  const [yearText, monthText] = month.split('-')
  const year = Number(yearText)
  const monthNumber = Number(monthText)
  if (!Number.isFinite(year) || !Number.isFinite(monthNumber)) return month
  if (monthNumber === 12) return `${year + 1}-01`
  return `${year}-${String(monthNumber + 1).padStart(2, '0')}`
}

function currentMonthKualaLumpur() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kuala_Lumpur',
    year: 'numeric',
    month: '2-digit',
  })
    .format(new Date())
    .slice(0, 7)
}

function carryForwardMessage(carried: number, expired: number, toMonth: string) {
  return `${carried} kredit telah di-carry forward ke ${toMonth}; ${expired} kredit luput`
}

async function getMonthlyUnusedCredit(
  env: Env,
  studentId: number,
  periodMonth: string,
) {
  const db = createDb(env.DB)
  const rows = await db
    .select({
      delta: creditLedger.delta,
      reason: creditLedger.reason,
      refType: creditLedger.refType,
    })
    .from(creditLedger)
    .where(
      and(
        eq(creditLedger.studentId, studentId),
        eq(creditLedger.periodMonth, periodMonth),
      ),
    )
    .all()

  let granted = 0
  let carriedIn = 0
  let lessonNet = 0

  for (const entry of rows) {
    if (
      entry.reason === 'monthly_grant' ||
      entry.reason === 'migration_opening'
    ) {
      granted += entry.delta
    } else if (entry.reason === 'carry_forward' && entry.delta > 0) {
      carriedIn += entry.delta
    }
    if (entry.refType === 'lesson') {
      lessonNet += entry.delta
    }
  }

  const used = Math.max(0, -lessonNet)
  return granted + carriedIn - used
}

async function getExistingCarryForward(
  env: Env,
  studentId: number,
  fromMonth: string,
) {
  const db = createDb(env.DB)
  const rows = await db
    .select({
      delta: creditLedger.delta,
      reason: creditLedger.reason,
      refId: creditLedger.refId,
    })
    .from(creditLedger)
    .where(
      and(
        eq(creditLedger.studentId, studentId),
        eq(creditLedger.periodMonth, fromMonth),
        eq(creditLedger.refType, 'carry_forward'),
      ),
    )
    .all()

  const carried = rows
    .filter((row) => row.reason === 'carry_forward' && row.delta < 0)
    .reduce((total, row) => total + Math.abs(row.delta), 0)
  const expired = rows
    .filter(
      (row) => row.reason === 'carry_forward_expired' && row.delta < 0,
    )
    .reduce((total, row) => total + Math.abs(row.delta), 0)

  return {
    confirmed: carried > 0 || expired > 0,
    carried,
    expired,
  }
}

export async function getCarryForwardPreview(
  env: Env,
  input: {
    studentUuid: string
    fromMonth: string
  },
) {
  const student = await findStudent(env, input.studentUuid)
  if (!student) return { error: 'STUDENT_NOT_FOUND' as const }
  if (input.fromMonth > currentMonthKualaLumpur()) {
    return { error: 'FUTURE_MONTH' as const }
  }

  const toMonth = nextMonth(input.fromMonth)
  const existing = await getExistingCarryForward(
    env,
    student.id,
    input.fromMonth,
  )
  const monthlyUnused = await getMonthlyUnusedCredit(
    env,
    student.id,
    input.fromMonth,
  )
  const available = existing.confirmed ? 0 : Math.max(0, monthlyUnused)

  return {
    student: {
      uuid: student.uuid,
      name: student.name,
      status: student.status,
      mode: student.mode,
    },
    fromMonth: input.fromMonth,
    toMonth,
    available,
    confirmed: existing.confirmed,
    carried: existing.carried,
    expired: existing.expired,
    message: existing.confirmed
      ? carryForwardMessage(existing.carried, existing.expired, toMonth)
      : null,
  }
}

export async function runCarryForward(
  env: Env,
  input: {
    studentUuid: string
    fromMonth: string
    amount: number
  },
  actorId: number,
) {
  if (!Number.isInteger(input.amount) || input.amount <= 0) {
    return { error: 'INVALID_AMOUNT' as const }
  }

  const student = await findStudent(env, input.studentUuid)
  if (!student) return { error: 'STUDENT_NOT_FOUND' as const }
  if (student.status !== 'active') {
    return { error: 'STUDENT_INACTIVE' as const }
  }
  if (input.fromMonth > currentMonthKualaLumpur()) {
    return { error: 'FUTURE_MONTH' as const }
  }

  const existing = await getExistingCarryForward(
    env,
    student.id,
    input.fromMonth,
  )
  if (existing.confirmed) {
    return { error: 'ALREADY_CONFIRMED' as const }
  }

  const monthlyUnused = await getMonthlyUnusedCredit(
    env,
    student.id,
    input.fromMonth,
  )
  const available = Math.max(0, monthlyUnused)
  if (available <= 0) {
    return { error: 'NO_CREDIT_TO_CARRY' as const }
  }
  if (input.amount > available) {
    return { error: 'AMOUNT_EXCEEDS_BALANCE' as const }
  }

  const toMonth = nextMonth(input.fromMonth)
  const expired = available - input.amount
  const refId = `${input.fromMonth}->${toMonth}`
  const baseKey = `credit-student-carry-${student.uuid}-${input.fromMonth}`

  await appendCreditEntry(env, {
    studentId: student.id,
    delta: -input.amount,
    reason: 'carry_forward',
    refType: 'carry_forward',
    refId,
    periodMonth: input.fromMonth,
    note: `Carry forward ${input.amount} to ${toMonth}`,
    idempotencyKey: `${baseKey}-out`,
    createdBy: actorId,
  })

  if (expired > 0) {
    await appendCreditEntry(env, {
      studentId: student.id,
      delta: -expired,
      reason: 'carry_forward_expired',
      refType: 'carry_forward',
      refId,
      periodMonth: input.fromMonth,
      note: `Expired ${expired} credit not carried forward to ${toMonth}`,
      idempotencyKey: `${baseKey}-expired`,
      createdBy: actorId,
    })
  }

  await appendCreditEntry(env, {
    studentId: student.id,
    delta: input.amount,
    reason: 'carry_forward',
    refType: 'carry_forward',
    refId,
    periodMonth: toMonth,
    note: `Carry forward ${input.amount} from ${input.fromMonth}`,
    idempotencyKey: `${baseKey}-in`,
    createdBy: actorId,
  })

  return {
    studentUuid: student.uuid,
    studentName: student.name,
    fromMonth: input.fromMonth,
    toMonth,
    available,
    carried: input.amount,
    expired,
    message: carryForwardMessage(input.amount, expired, toMonth),
  }
}

function monthEndDate(month: string) {
  const [yearText, monthText] = month.split('-')
  const year = Number(yearText)
  const monthNumber = Number(monthText)
  if (!Number.isFinite(year) || !Number.isFinite(monthNumber)) {
    return `${month}-31`
  }
  const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate()
  return `${year}-${String(monthNumber).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`
}

function isStudentActiveInMonth(
  student: {
    status: string
    intake: string
    currentTeacherId?: number | null
  },
  events: Array<{ status: string; effectiveDate: string; id: number }>,
  monthStart: string,
  monthEnd: string,
  hasLedgerActivity: boolean,
) {
  const intakeDate = student.intake.slice(0, 10)
  if (intakeDate > monthEnd) return false

  if (events.length === 0) {
    if (student.status === 'active') return true
    // Some legacy imports have no status history for removed students. Only
    // surface them when the selected month actually has ledger activity.
    return hasLedgerActivity && student.status !== 'waiting'
  }

  const timeline = events.map((event) => ({
    status: event.status,
    effectiveDate: event.effectiveDate.slice(0, 10),
    id: event.id,
  }))
  timeline.sort((left, right) => {
    const dateCompare = left.effectiveDate.localeCompare(right.effectiveDate)
    if (dateCompare !== 0) return dateCompare
    return left.id - right.id
  })

  const latest = timeline[timeline.length - 1]
  // Legacy imports can contain a currently active student whose latest
  // status event is an old inactive/removed event without a matching
  // reactivation event. Treat them as active again from the next month.
  if (
    student.status === 'active' &&
    latest &&
    latest.status !== 'active'
  ) {
    const nextActiveMonth = nextMonth(latest.effectiveDate.slice(0, 7))
    timeline.push({
      status: 'active',
      effectiveDate: `${nextActiveMonth}-01`,
      id: Number.MAX_SAFE_INTEGER,
    })
  }

  let status = student.status === 'waiting' ? 'waiting' : 'active'
  let cursor = intakeDate
  let index = 0

  while (
    index < timeline.length &&
    timeline[index]!.effectiveDate <= intakeDate
  ) {
    status = timeline[index]!.status
    index += 1
  }

  for (; index < timeline.length; index += 1) {
    const event = timeline[index]!
    const eventDate = event.effectiveDate
    if (
      status === 'active' &&
      cursor < eventDate &&
      cursor <= monthEnd &&
      eventDate > monthStart
    ) {
      return true
    }
    status = event.status
    cursor = eventDate
  }

  return status === 'active' && cursor <= monthEnd
}

function pickTeacherForMonth(
  student: {
    currentTeacherId: number | null
  },
  studentClasses: Array<{
    id: number
    teacherId: number
    startedAt: string
    endedAt: string | null
  }>,
  monthEnd: string,
) {
  const eligible = studentClasses.filter((classRow) => {
    if (classRow.startedAt.slice(0, 10) > monthEnd) return false
    if (
      classRow.endedAt &&
      classRow.endedAt.slice(0, 10) < monthEnd
    ) {
      return false
    }
    return true
  })

  if (eligible.length === 0) {
    return studentClasses.length === 0 ? student.currentTeacherId : null
  }

  eligible.sort((left, right) => {
    const dateCompare = right.startedAt
      .slice(0, 10)
      .localeCompare(left.startedAt.slice(0, 10))
    if (dateCompare !== 0) return dateCompare
    return right.id - left.id
  })

  return eligible[0]?.teacherId ?? null
}

export interface MonthlyCreditStudentRow {
  studentUuid: string
  name: string
  status: string
  mode: string
  granted: number
  carriedIn: number
  used: number
  unused: number
  carriedForward: number
  expired: number
  carryForwardConfirmed: boolean
  carryForwardMessage: string | null
}

export interface MonthlyCreditTeacherRow {
  teacherUuid: string
  teacherCode: string | null
  teacherName: string
  studentCount: number
  granted: number
  carriedIn: number
  used: number
  unused: number
  carriedForward: number
  expired: number
  students: MonthlyCreditStudentRow[]
}

export async function getMonthlyCreditsReport(
  env: Env,
  input: {
    periodMonth: string
    teacherUuid?: string | null
  },
) {
  const db = createDb(env.DB)
  const periodMonth = input.periodMonth
  const monthStart = `${periodMonth}-01`
  const monthEnd = monthEndDate(periodMonth)
  const followingMonth = nextMonth(periodMonth)

  const [
    studentRows,
    eventRows,
    classRows,
    teacherRows,
    ledgerRows,
  ] = await Promise.all([
    db
      .select({
        id: students.id,
        uuid: students.uuid,
        name: users.name,
        status: students.status,
        mode: students.mode,
        intake: students.intake,
        currentTeacherId: students.currentTeacherId,
      })
      .from(students)
      .innerJoin(users, eq(students.userId, users.id))
      .all(),
    db
      .select({
        studentId: studentStatusEvents.studentId,
        status: studentStatusEvents.status,
        effectiveDate: studentStatusEvents.effectiveDate,
        id: studentStatusEvents.id,
      })
      .from(studentStatusEvents)
      .all(),
    db
      .select({
        id: classes.id,
        studentId: classes.studentId,
        teacherId: classes.teacherId,
        startedAt: classes.startedAt,
        endedAt: classes.endedAt,
      })
      .from(classes)
      .all(),
    db
      .select({
        id: teachers.id,
        uuid: teachers.uuid,
        code: teachers.code,
        name: users.name,
      })
      .from(teachers)
      .innerJoin(users, eq(teachers.userId, users.id))
      .all(),
    db
      .select({
        studentId: creditLedger.studentId,
        delta: creditLedger.delta,
        reason: creditLedger.reason,
        refType: creditLedger.refType,
      })
      .from(creditLedger)
      .where(eq(creditLedger.periodMonth, periodMonth))
      .all(),
  ])

  const eventsByStudent = new Map<
    number,
    Array<{ status: string; effectiveDate: string; id: number }>
  >()
  for (const event of eventRows) {
    const list = eventsByStudent.get(event.studentId) ?? []
    list.push(event)
    eventsByStudent.set(event.studentId, list)
  }
  for (const list of eventsByStudent.values()) {
    list.sort((left, right) => {
      const dateCompare = left.effectiveDate.localeCompare(right.effectiveDate)
      if (dateCompare !== 0) return dateCompare
      return left.id - right.id
    })
  }

  const classesByStudent = new Map<
    number,
    Array<{
      id: number
      teacherId: number
      startedAt: string
      endedAt: string | null
    }>
  >()
  for (const classRow of classRows) {
    const list = classesByStudent.get(classRow.studentId) ?? []
    list.push(classRow)
    classesByStudent.set(classRow.studentId, list)
  }

  const teacherById = new Map(teacherRows.map((row) => [row.id, row]))
  const scopedTeacher = input.teacherUuid
    ? teacherRows.find((row) => row.uuid === input.teacherUuid) ?? null
    : null

  const emptyTotals = () => ({
    granted: 0,
    carriedIn: 0,
    used: 0,
    unused: 0,
    carriedForward: 0,
    expired: 0,
    lessonNet: 0,
  })

  const ledgerByStudent = new Map<
    number,
    ReturnType<typeof emptyTotals>
  >()
  for (const entry of ledgerRows) {
    const totals =
      ledgerByStudent.get(entry.studentId) ?? emptyTotals()

    if (
      entry.reason === 'monthly_grant' ||
      entry.reason === 'migration_opening'
    ) {
      totals.granted += entry.delta
    } else if (entry.reason === 'carry_forward') {
      if (entry.delta > 0) totals.carriedIn += entry.delta
      else if (entry.delta < 0) totals.carriedForward += -entry.delta
    } else if (
      entry.reason === 'carry_forward_expired' &&
      entry.delta < 0
    ) {
      totals.expired += -entry.delta
    }

    if (entry.refType === 'lesson') {
      totals.lessonNet += entry.delta
    }

    ledgerByStudent.set(entry.studentId, totals)
  }

  const groupedStudents = new Map<
    number | null,
    MonthlyCreditStudentRow[]
  >()

  for (const student of studentRows) {
    const totals = ledgerByStudent.get(student.id) ?? emptyTotals()
    if (
      !isStudentActiveInMonth(
        student,
        eventsByStudent.get(student.id) ?? [],
        monthStart,
        monthEnd,
        ledgerByStudent.has(student.id),
      )
    ) {
      continue
    }

    const teacherId = pickTeacherForMonth(
      student,
      classesByStudent.get(student.id) ?? [],
      monthEnd,
    )

    if (
      input.teacherUuid &&
      (!scopedTeacher || teacherId !== scopedTeacher.id)
    ) {
      continue
    }

    const used = Math.max(0, -totals.lessonNet)
    const unused = totals.granted + totals.carriedIn - used
    const carryForwardConfirmed =
      totals.carriedForward > 0 || totals.expired > 0
    const carryForwardNote = carryForwardConfirmed
      ? carryForwardMessage(
          totals.carriedForward,
          totals.expired,
          followingMonth,
        )
      : null

    const row: MonthlyCreditStudentRow = {
      studentUuid: student.uuid,
      name: student.name,
      status: student.status,
      mode: student.mode,
      granted: totals.granted,
      carriedIn: totals.carriedIn,
      used,
      unused,
      carriedForward: totals.carriedForward,
      expired: totals.expired,
      carryForwardConfirmed,
      carryForwardMessage: carryForwardNote,
    }

    const list = groupedStudents.get(teacherId) ?? []
    list.push(row)
    groupedStudents.set(teacherId, list)
  }

  const teachersReport: MonthlyCreditTeacherRow[] = []
  for (const [teacherId, studentList] of groupedStudents.entries()) {
    const teacher = teacherId != null ? teacherById.get(teacherId) : null
    studentList.sort((left, right) =>
      left.name.localeCompare(right.name, undefined, {
        sensitivity: 'base',
      }),
    )

    const totals = studentList.reduce(
      (sum, row) => ({
        granted: sum.granted + row.granted,
        carriedIn: sum.carriedIn + row.carriedIn,
        used: sum.used + row.used,
        unused: sum.unused + row.unused,
        carriedForward: sum.carriedForward + row.carriedForward,
        expired: sum.expired + row.expired,
      }),
      {
        granted: 0,
        carriedIn: 0,
        used: 0,
        unused: 0,
        carriedForward: 0,
        expired: 0,
      },
    )

    teachersReport.push({
      teacherUuid: teacher?.uuid ?? 'unassigned',
      teacherCode: teacher?.code ?? null,
      teacherName: teacher?.name ?? 'Unassigned',
      studentCount: studentList.length,
      ...totals,
      students: studentList,
    })
  }

  teachersReport.sort((left, right) => {
    if (left.teacherUuid === 'unassigned') return 1
    if (right.teacherUuid === 'unassigned') return -1
    return (
      left.teacherName.localeCompare(right.teacherName, undefined, {
        sensitivity: 'base',
      }) || left.teacherUuid.localeCompare(right.teacherUuid)
    )
  })

  const totals = teachersReport.reduce(
    (sum, teacher) => ({
      teachers: sum.teachers + 1,
      students: sum.students + teacher.studentCount,
      granted: sum.granted + teacher.granted,
      carriedIn: sum.carriedIn + teacher.carriedIn,
      used: sum.used + teacher.used,
      unused: sum.unused + teacher.unused,
      carriedForward: sum.carriedForward + teacher.carriedForward,
      expired: sum.expired + teacher.expired,
    }),
    {
      teachers: 0,
      students: 0,
      granted: 0,
      carriedIn: 0,
      used: 0,
      unused: 0,
      carriedForward: 0,
      expired: 0,
    },
  )

  return {
    periodMonth,
    nextMonth: followingMonth,
    totals,
    teachers: teachersReport,
  }
}

export async function getCreditReconciliation(env: Env, periodMonth: string) {
  const db = createDb(env.DB)

  const byReason = await db
    .select({
      reason: creditLedger.reason,
      count: sql<number>`count(*)`,
      delta: sql<number>`coalesce(sum(${creditLedger.delta}), 0)`,
    })
    .from(creditLedger)
    .where(eq(creditLedger.periodMonth, periodMonth))
    .groupBy(creditLedger.reason)
    .all()

  const balanceRow = await db
    .select({
      balance: sql<number>`coalesce(sum(${creditLedger.delta}), 0)`,
    })
    .from(creditLedger)
    .get()

  const lessonExpected = await db
    .select({
      credit: sql<number>`coalesce(sum(case when ${lessons.attended} = 1 then ${lessons.credit} else 0 end), 0)`,
    })
    .from(lessons)
    .where(eq(lessons.periodMonth, periodMonth))
    .get()

  const lessonLedger = await db
    .select({
      net: sql<number>`coalesce(sum(${creditLedger.delta}), 0)`,
    })
    .from(creditLedger)
    .where(
      and(
        eq(creditLedger.refType, 'lesson'),
        eq(creditLedger.periodMonth, periodMonth),
      ),
    )
    .get()

  const reasons = byReason.map((row) => ({
    reason: row.reason,
    count: Number(row.count),
    delta: Number(row.delta),
  }))
  const reasonMap = new Map(reasons.map((row) => [row.reason, row.delta]))
  const expectedLessonNet = -Number(lessonExpected?.credit ?? 0)
  const actualLessonNet = Number(lessonLedger?.net ?? 0)

  return {
    periodMonth,
    balance: Number(balanceRow?.balance ?? 0),
    byReason: reasons,
    monthlyGrant: Number(reasonMap.get('monthly_grant') ?? 0),
    lessonCredit: Number(reasonMap.get('lesson_attended') ?? 0),
    carryForward: Number(reasonMap.get('carry_forward') ?? 0),
    manualAdjustment: Number(reasonMap.get('manual_adjustment') ?? 0),
    burn: Number(reasonMap.get('burn') ?? 0),
    reversal: Number(reasonMap.get('reversal') ?? 0),
    migrationOpening: Number(reasonMap.get('migration_opening') ?? 0),
    lessonCreditExpected: expectedLessonNet,
    lessonCreditLedger: actualLessonNet,
    difference: actualLessonNet - expectedLessonNet,
  }
}
