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
  creditLedger,
  createDb,
  lessons,
  packages,
  students,
  users,
} from '@cqms/db'
import type { Env } from '../types'

export const CREDIT_REASONS = [
  'monthly_grant',
  'lesson_attended',
  'carry_forward',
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
    idempotencyKey: `lesson-credit-${input.lessonUuid}-${targetNet}-${currentNet}`,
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

export async function runCarryForward(
  env: Env,
  input: {
    fromMonth: string
    toMonth: string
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
    .select({ id: students.id, uuid: students.uuid, name: users.name })
    .from(students)
    .innerJoin(users, eq(students.userId, users.id))
    .where(and(...conditions))
    .all()

  let carried = 0
  let skippedExisting = 0
  let skippedZero = 0

  for (const student of studentRows) {
    const balance = await sumCredits(env, student.id, input.fromMonth)
    if (balance <= 0) {
      skippedZero += 1
      continue
    }

    const outKey = `credit-carry-out-${student.uuid}-${input.fromMonth}-${input.toMonth}`
    const inKey = `credit-carry-in-${student.uuid}-${input.fromMonth}-${input.toMonth}`

    const outResult = await appendCreditEntry(env, {
      studentId: student.id,
      delta: -balance,
      reason: 'carry_forward',
      refType: 'carry_forward',
      refId: `${input.fromMonth}->${input.toMonth}`,
      periodMonth: input.fromMonth,
      note: `Carry forward to ${input.toMonth}`,
      idempotencyKey: outKey,
      createdBy: actorId,
    })

    await appendCreditEntry(env, {
      studentId: student.id,
      delta: balance,
      reason: 'carry_forward',
      refType: 'carry_forward',
      refId: `${input.fromMonth}->${input.toMonth}`,
      periodMonth: input.toMonth,
      note: `Carry forward from ${input.fromMonth}`,
      idempotencyKey: inKey,
      createdBy: actorId,
    })

    if (outResult.created) carried += 1
    else skippedExisting += 1
  }

  return {
    fromMonth: input.fromMonth,
    toMonth: input.toMonth,
    totalStudents: studentRows.length,
    carried,
    skippedExisting,
    skippedZero,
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
