import { and, desc, eq, inArray, like, sql } from 'drizzle-orm'
import {
  createDb,
  files,
  lessons,
  payoutItems,
  payoutProofs,
  payouts,
  teachers,
  users,
} from '@cqms/db'
import type { Env } from '../types'
import { queuePayoutPaidNotification } from './notifications'
import { modelUuid } from '@cqms/shared'

export const PAYOUT_STATUSES = [
  'draft',
  'submitted',
  'approved',
  'paid',
  'void',
] as const

export type PayoutStatus = (typeof PAYOUT_STATUSES)[number]

export interface PayoutListFilters {
  q?: string
  teacherUuid?: string
  status?: string
  periodMonth?: string
  page: number
  perPage: number
}

export interface PayoutItemInput {
  label: string
  amountSen: number
  note?: string | null
}

export interface PayoutInput {
  teacherUuid: string
  periodMonth: string
  amountSen: number
  remarks?: string | null
  items?: PayoutItemInput[]
}

export async function listPayouts(env: Env, filters: PayoutListFilters) {
  const db = createDb(env.DB)
  const conditions = []

  if (filters.status) {
    conditions.push(eq(payouts.status, filters.status as never))
  }
  if (filters.periodMonth) {
    conditions.push(eq(payouts.periodMonth, filters.periodMonth))
  }
  if (filters.teacherUuid) {
    const teacher = await db
      .select({ id: teachers.id })
      .from(teachers)
      .where(eq(teachers.uuid, filters.teacherUuid))
      .get()
    if (teacher) conditions.push(eq(payouts.teacherId, teacher.id))
  }
  if (filters.q?.trim()) {
    const search = `%${filters.q.trim()}%`
    conditions.push(
      sql`(${users.name} like ${search} or ${teachers.code} like ${search})`,
    )
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined
  const offset = (filters.page - 1) * filters.perPage

  const totalRow = await db
    .select({ count: sql<number>`count(*)` })
    .from(payouts)
    .innerJoin(teachers, eq(payouts.teacherId, teachers.id))
    .innerJoin(users, eq(teachers.userId, users.id))
    .where(where)
    .get()

  const rows = await db
    .select({
      id: payouts.id,
      uuid: payouts.uuid,
      teacherUuid: teachers.uuid,
      teacherCode: teachers.code,
      teacherName: users.name,
      periodMonth: payouts.periodMonth,
      amountSen: payouts.amountSen,
      status: payouts.status,
      remarks: payouts.remarks,
      approvedAt: payouts.approvedAt,
      paidAt: payouts.paidAt,
      paymentReference: payouts.paymentReference,
      createdAt: payouts.createdAt,
      proofCount: sql<number>`(
        select count(*) from payout_proofs pp where pp.payout_id = ${payouts.id}
      )`,
      itemCount: sql<number>`(
        select count(*) from payout_items pi where pi.payout_id = ${payouts.id}
      )`,
    })
    .from(payouts)
    .innerJoin(teachers, eq(payouts.teacherId, teachers.id))
    .innerJoin(users, eq(teachers.userId, users.id))
    .where(where)
    .orderBy(desc(payouts.periodMonth), desc(payouts.id))
    .limit(filters.perPage)
    .offset(offset)
    .all()

  return {
    items: rows.map((row) => ({
      ...row,
      proofCount: Number(row.proofCount),
      itemCount: Number(row.itemCount),
    })),
    pagination: {
      page: filters.page,
      perPage: filters.perPage,
      total: totalRow?.count ?? 0,
      totalPages: Math.max(1, Math.ceil((totalRow?.count ?? 0) / filters.perPage)),
    },
  }
}

export async function getPayoutDetail(env: Env, uuid: string) {
  const db = createDb(env.DB)
  const payout = await db
    .select({
      id: payouts.id,
      uuid: payouts.uuid,
      teacherUuid: teachers.uuid,
      teacherCode: teachers.code,
      teacherName: users.name,
      periodMonth: payouts.periodMonth,
      amountSen: payouts.amountSen,
      status: payouts.status,
      remarks: payouts.remarks,
      approvedBy: payouts.approvedBy,
      approvedAt: payouts.approvedAt,
      paidAt: payouts.paidAt,
      paymentReference: payouts.paymentReference,
      createdAt: payouts.createdAt,
      updatedAt: payouts.updatedAt,
      voidedAt: payouts.voidedAt,
      voidReason: payouts.voidReason,
    })
    .from(payouts)
    .innerJoin(teachers, eq(payouts.teacherId, teachers.id))
    .innerJoin(users, eq(teachers.userId, users.id))
    .where(eq(payouts.uuid, uuid))
    .get()

  if (!payout) return null

  const [items, proofs] = await Promise.all([
    db
      .select()
      .from(payoutItems)
      .where(eq(payoutItems.payoutId, payout.id))
      .all(),
    db
      .select({
        id: payoutProofs.id,
        fileUuid: files.uuid,
        mimeType: files.mimeType,
        sizeBytes: files.sizeBytes,
        createdAt: payoutProofs.createdAt,
      })
      .from(payoutProofs)
      .innerJoin(files, eq(payoutProofs.fileId, files.id))
      .where(eq(payoutProofs.payoutId, payout.id))
      .all(),
  ])

  return { ...payout, items, proofs }
}

export async function createPayout(
  env: Env,
  input: PayoutInput,
  actorId: number,
) {
  const db = createDb(env.DB)
  const teacher = await db
    .select({ id: teachers.id })
    .from(teachers)
    .where(eq(teachers.uuid, input.teacherUuid))
    .get()

  if (!teacher) return { error: 'TEACHER_NOT_FOUND' as const }
  if (input.amountSen <= 0) return { error: 'INVALID_AMOUNT' as const }

  const existing = await db
    .select({ id: payouts.id })
    .from(payouts)
    .where(
      and(
        eq(payouts.teacherId, teacher.id),
        eq(payouts.periodMonth, input.periodMonth),
        sql`${payouts.status} <> 'void'`,
      ),
    )
    .get()

  if (existing) return { error: 'PAYOUT_EXISTS' as const }

  const now = new Date().toISOString()
  const uuid = modelUuid('payouts')

  await db.insert(payouts).values({
    uuid,
    teacherId: teacher.id,
    periodMonth: input.periodMonth,
    amountSen: input.amountSen,
    status: 'draft',
    remarks: input.remarks || null,
    createdBy: actorId,
    createdAt: now,
    updatedAt: now,
  })

  const payout = await db
    .select({ id: payouts.id })
    .from(payouts)
    .where(eq(payouts.uuid, uuid))
    .get()

  if (payout && input.items && input.items.length > 0) {
    await db.insert(payoutItems).values(
      input.items.map((item) => ({
        payoutId: payout.id,
        label: item.label,
        amountSen: item.amountSen,
        note: item.note || null,
        createdAt: now,
      })),
    )
  }

  return { payoutUuid: uuid }
}

export async function updatePayout(
  env: Env,
  uuid: string,
  input: Partial<PayoutInput>,
) {
  const db = createDb(env.DB)
  const payout = await db
    .select({ id: payouts.id, status: payouts.status })
    .from(payouts)
    .where(eq(payouts.uuid, uuid))
    .get()

  if (!payout) return { error: 'NOT_FOUND' as const }
  if (payout.status !== 'draft') return { error: 'NOT_DRAFT' as const }
  if (input.amountSen != null && input.amountSen <= 0) {
    return { error: 'INVALID_AMOUNT' as const }
  }

  const now = new Date().toISOString()

  await db
    .update(payouts)
    .set({
      amountSen: input.amountSen,
      remarks: input.remarks,
      updatedAt: now,
    })
    .where(eq(payouts.id, payout.id))

  if (input.items) {
    await db.delete(payoutItems).where(eq(payoutItems.payoutId, payout.id))
    if (input.items.length > 0) {
      await db.insert(payoutItems).values(
        input.items.map((item) => ({
          payoutId: payout.id,
          label: item.label,
          amountSen: item.amountSen,
          note: item.note || null,
          createdAt: now,
        })),
      )
    }
  }

  return { ok: true as const }
}

export async function submitPayout(env: Env, uuid: string) {
  const db = createDb(env.DB)
  const payout = await db
    .select({ id: payouts.id, status: payouts.status })
    .from(payouts)
    .where(eq(payouts.uuid, uuid))
    .get()

  if (!payout) return { error: 'NOT_FOUND' as const }
  if (payout.status !== 'draft') return { error: 'NOT_DRAFT' as const }

  await db
    .update(payouts)
    .set({ status: 'submitted', updatedAt: new Date().toISOString() })
    .where(eq(payouts.id, payout.id))

  return { ok: true as const }
}

export async function approvePayout(env: Env, uuid: string, actorId: number) {
  const db = createDb(env.DB)
  const payout = await db
    .select({ id: payouts.id, status: payouts.status })
    .from(payouts)
    .where(eq(payouts.uuid, uuid))
    .get()

  if (!payout) return { error: 'NOT_FOUND' as const }
  if (payout.status !== 'submitted') return { error: 'NOT_SUBMITTED' as const }

  const now = new Date().toISOString()
  await db
    .update(payouts)
    .set({
      status: 'approved',
      approvedBy: actorId,
      approvedAt: now,
      updatedAt: now,
    })
    .where(eq(payouts.id, payout.id))

  return { ok: true as const }
}

export async function markPayoutPaid(
  env: Env,
  uuid: string,
  input: { paidAt: string; paymentReference?: string | null },
) {
  const db = createDb(env.DB)
  const payout = await db
    .select({ id: payouts.id, status: payouts.status })
    .from(payouts)
    .where(eq(payouts.uuid, uuid))
    .get()

  if (!payout) return { error: 'NOT_FOUND' as const }
  if (payout.status !== 'approved') {
    return { error: 'NOT_APPROVED' as const }
  }

  await db
    .update(payouts)
    .set({
      status: 'paid',
      paidAt: input.paidAt,
      paymentReference: input.paymentReference || null,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(payouts.id, payout.id))

  await queuePayoutPaidNotification(env, uuid)

  return { ok: true as const }
}

export async function voidPayout(
  env: Env,
  uuid: string,
  reason: string,
) {
  const db = createDb(env.DB)
  const payout = await db
    .select({ id: payouts.id, status: payouts.status })
    .from(payouts)
    .where(eq(payouts.uuid, uuid))
    .get()

  if (!payout) return { error: 'NOT_FOUND' as const }
  if (payout.status === 'void') return { error: 'ALREADY_VOID' as const }
  if (payout.status === 'paid') return { error: 'PAYOUT_PAID' as const }

  const now = new Date().toISOString()
  await db
    .update(payouts)
    .set({
      status: 'void',
      voidedAt: now,
      voidReason: reason,
      updatedAt: now,
    })
    .where(eq(payouts.id, payout.id))

  return { ok: true as const }
}

export async function addPayoutProof(
  env: Env,
  uuid: string,
  fileUuid: string,
) {
  const db = createDb(env.DB)
  const payout = await db
    .select({ id: payouts.id, status: payouts.status })
    .from(payouts)
    .where(eq(payouts.uuid, uuid))
    .get()

  if (!payout) return { error: 'PAYOUT_NOT_FOUND' as const }
  if (payout.status === 'void') return { error: 'PAYOUT_VOID' as const }

  const file = await db
    .select({ id: files.id, purpose: files.purpose, deletedAt: files.deletedAt })
    .from(files)
    .where(eq(files.uuid, fileUuid))
    .get()

  if (!file || file.deletedAt || file.purpose !== 'payout_proof') {
    return { error: 'PROOF_NOT_FOUND' as const }
  }

  const existing = await db
    .select({ id: payoutProofs.id })
    .from(payoutProofs)
    .where(
      and(
        eq(payoutProofs.payoutId, payout.id),
        eq(payoutProofs.fileId, file.id),
      ),
    )
    .get()

  if (existing) return { error: 'PROOF_EXISTS' as const }

  await db.insert(payoutProofs).values({
    payoutId: payout.id,
    fileId: file.id,
    createdAt: new Date().toISOString(),
  })

  return { ok: true as const }
}

export async function getPayoutReport(env: Env, periodMonth: string) {
  const db = createDb(env.DB)

  const statusRows = await db
    .select({
      status: payouts.status,
      count: sql<number>`count(*)`,
      amountSen: sql<number>`coalesce(sum(${payouts.amountSen}), 0)`,
    })
    .from(payouts)
    .where(eq(payouts.periodMonth, periodMonth))
    .groupBy(payouts.status)
    .all()

  const rows = await db
    .select({
      teacherUuid: teachers.uuid,
      teacherCode: teachers.code,
      teacherName: users.name,
      amountSen: sql<number>`coalesce(sum(${payouts.amountSen}), 0)`,
      payoutCount: sql<number>`count(*)`,
      proofCount: sql<number>`(
        select count(*) from payout_proofs pp
        join payouts p2 on p2.id = pp.payout_id
        where p2.teacher_id = ${payouts.teacherId}
          and p2.period_month = ${periodMonth}
      )`,
      lessonCount: sql<number>`(
        select count(*) from lessons l
        where l.teacher_id = ${payouts.teacherId}
          and l.period_month = ${periodMonth}
      )`,
      lessonCredit: sql<number>`(
        select coalesce(sum(l.credit), 0) from lessons l
        where l.teacher_id = ${payouts.teacherId}
          and l.period_month = ${periodMonth}
      )`,
    })
    .from(payouts)
    .innerJoin(teachers, eq(payouts.teacherId, teachers.id))
    .innerJoin(users, eq(teachers.userId, users.id))
    .where(
      and(
        eq(payouts.periodMonth, periodMonth),
        sql`${payouts.status} <> 'void'`,
      ),
    )
    .groupBy(teachers.id)
    .orderBy(users.name)
    .all()

  const pending = await db
    .select({
      uuid: payouts.uuid,
      teacherCode: teachers.code,
      teacherName: users.name,
      amountSen: payouts.amountSen,
      periodMonth: payouts.periodMonth,
      createdAt: payouts.createdAt,
    })
    .from(payouts)
    .innerJoin(teachers, eq(payouts.teacherId, teachers.id))
    .innerJoin(users, eq(teachers.userId, users.id))
    .where(
      and(
        eq(payouts.periodMonth, periodMonth),
        eq(payouts.status, 'submitted'),
      ),
    )
    .orderBy(desc(payouts.createdAt))
    .all()

  const statusMap = new Map(statusRows.map((row) => [row.status, row]))

  return {
    periodMonth,
    statusCounts: {
      draft: Number(statusMap.get('draft')?.count ?? 0),
      submitted: Number(statusMap.get('submitted')?.count ?? 0),
      approved: Number(statusMap.get('approved')?.count ?? 0),
      paid: Number(statusMap.get('paid')?.count ?? 0),
      void: Number(statusMap.get('void')?.count ?? 0),
    },
    statusAmounts: {
      draft: Number(statusMap.get('draft')?.amountSen ?? 0),
      submitted: Number(statusMap.get('submitted')?.amountSen ?? 0),
      approved: Number(statusMap.get('approved')?.amountSen ?? 0),
      paid: Number(statusMap.get('paid')?.amountSen ?? 0),
      void: Number(statusMap.get('void')?.amountSen ?? 0),
    },
    byTeacher: rows.map((row) => ({
      teacherUuid: row.teacherUuid,
      teacherCode: row.teacherCode,
      teacherName: row.teacherName,
      amountSen: Number(row.amountSen),
      payoutCount: Number(row.payoutCount),
      proofCount: Number(row.proofCount),
      lessonCount: Number(row.lessonCount),
      lessonCredit: Number(row.lessonCredit),
    })),
    pending,
  }
}

export async function getMyPayouts(env: Env, userId: number) {
  const db = createDb(env.DB)
  const teacher = await db
    .select({ id: teachers.id, uuid: teachers.uuid, code: teachers.code })
    .from(teachers)
    .where(eq(teachers.userId, userId))
    .get()

  if (!teacher) return { error: 'NOT_TEACHER' as const }

  const rows = await db
    .select({
      uuid: payouts.uuid,
      periodMonth: payouts.periodMonth,
      amountSen: payouts.amountSen,
      status: payouts.status,
      paidAt: payouts.paidAt,
      paymentReference: payouts.paymentReference,
      remarks: payouts.remarks,
    })
    .from(payouts)
    .where(
      and(
        eq(payouts.teacherId, teacher.id),
        inArray(payouts.status, ['submitted', 'approved', 'paid', 'void']),
      ),
    )
    .orderBy(desc(payouts.periodMonth), desc(payouts.id))
    .all()

  return { teacher, items: rows }
}
