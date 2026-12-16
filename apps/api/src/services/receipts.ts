import { and, desc, eq, like, sql } from 'drizzle-orm'
import {
  createDb,
  invoices,
  packages,
  payments,
  receipts,
  students,
  users,
} from '@cqms/db'
import type { Env } from '../types'
import { modelUuid } from '@cqms/shared'

export interface ReceiptListFilters {
  periodMonth?: string
  periodYear?: string
  studentUuid?: string
  invoiceUuid?: string
  q?: string
  page: number
  perPage: number
}

async function nextReceiptNumber(env: Env, periodMonth: string) {
  const db = createDb(env.DB)
  const row = await db
    .select({ count: sql<number>`count(*)` })
    .from(receipts)
    .where(eq(receipts.periodMonth, periodMonth))
    .get()

  const next = Number(row?.count ?? 0) + 1
  return `RC-${periodMonth.replace('-', '')}-${String(next).padStart(6, '0')}`
}

export async function createReceiptForPayment(
  env: Env,
  input: {
    paymentId: number
    invoiceId: number | null
    amountSen: number
    periodMonth: string
    issuedBy: number | null
  },
) {
  const db = createDb(env.DB)
  const existing = await db
    .select()
    .from(receipts)
    .where(eq(receipts.paymentId, input.paymentId))
    .get()

  if (existing) return { receipt: existing, created: false as const }

  const now = new Date().toISOString()
  const uuid = modelUuid('receipts')
  const receiptNumber = await nextReceiptNumber(env, input.periodMonth)

  await db.insert(receipts).values({
    uuid,
    receiptNumber,
    paymentId: input.paymentId,
    invoiceId: input.invoiceId,
    amountSen: input.amountSen,
    periodMonth: input.periodMonth,
    issuedAt: now,
    issuedBy: input.issuedBy,
    createdAt: now,
  })

  const receipt = await db
    .select()
    .from(receipts)
    .where(eq(receipts.uuid, uuid))
    .get()

  return { receipt: receipt!, created: true as const }
}

export async function listReceipts(env: Env, filters: ReceiptListFilters) {
  const db = createDb(env.DB)
  const conditions = []

  if (filters.periodMonth) {
    conditions.push(eq(receipts.periodMonth, filters.periodMonth))
  }
  if (filters.periodYear) {
    conditions.push(like(receipts.periodMonth, `${filters.periodYear}-%`))
  }
  if (filters.invoiceUuid) {
    const invoice = await db
      .select({ id: invoices.id })
      .from(invoices)
      .where(eq(invoices.uuid, filters.invoiceUuid))
      .get()
    if (invoice) conditions.push(eq(receipts.invoiceId, invoice.id))
  }
  if (filters.studentUuid) {
    const student = await db
      .select({ id: students.id })
      .from(students)
      .where(eq(students.uuid, filters.studentUuid))
      .get()
    if (student) conditions.push(eq(invoices.studentId, student.id))
  }
  if (filters.q?.trim()) {
    const search = `%${filters.q.trim()}%`
    conditions.push(
      sql`(${users.name} like ${search} or ${receipts.receiptNumber} like ${search})`,
    )
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined
  const offset = (filters.page - 1) * filters.perPage

  const totalRow = await db
    .select({ count: sql<number>`count(*)` })
    .from(receipts)
    .innerJoin(payments, eq(receipts.paymentId, payments.id))
    .innerJoin(invoices, eq(payments.invoiceId, invoices.id))
    .innerJoin(students, eq(invoices.studentId, students.id))
    .innerJoin(users, eq(students.userId, users.id))
    .where(where)
    .get()

  const rows = await db
    .select({
      id: receipts.id,
      uuid: receipts.uuid,
      receiptNumber: receipts.receiptNumber,
      paymentUuid: payments.uuid,
      invoiceUuid: invoices.uuid,
      studentUuid: students.uuid,
      studentName: users.name,
      amountSen: receipts.amountSen,
      periodMonth: receipts.periodMonth,
      issuedAt: receipts.issuedAt,
      voidedAt: receipts.voidedAt,
    })
    .from(receipts)
    .innerJoin(payments, eq(receipts.paymentId, payments.id))
    .innerJoin(invoices, eq(payments.invoiceId, invoices.id))
    .innerJoin(students, eq(invoices.studentId, students.id))
    .innerJoin(users, eq(students.userId, users.id))
    .where(where)
    .orderBy(desc(receipts.issuedAt), desc(receipts.id))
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

export async function getReceiptDetail(env: Env, uuid: string) {
  const db = createDb(env.DB)
  const row = await db
    .select({
      id: receipts.id,
      uuid: receipts.uuid,
      receiptNumber: receipts.receiptNumber,
      amountSen: receipts.amountSen,
      periodMonth: receipts.periodMonth,
      issuedAt: receipts.issuedAt,
      voidedAt: receipts.voidedAt,
      paymentUuid: payments.uuid,
      paymentMethod: payments.method,
      paymentStatus: payments.status,
      paidAt: payments.paidAt,
      invoiceId: invoices.id,
      invoiceUuid: invoices.uuid,
      invoiceStatus: invoices.status,
      invoiceAmountSen: invoices.amountSen,
      packageCode: invoices.packageCode,
      packageName: packages.name,
      studentUuid: students.uuid,
      studentName: users.name,
      studentPhone: users.phone,
    })
    .from(receipts)
    .innerJoin(payments, eq(receipts.paymentId, payments.id))
    .innerJoin(invoices, eq(payments.invoiceId, invoices.id))
    .innerJoin(students, eq(invoices.studentId, students.id))
    .innerJoin(users, eq(students.userId, users.id))
    .leftJoin(packages, eq(packages.id, invoices.packageId))
    .where(eq(receipts.uuid, uuid))
    .get()

  if (!row) return null

  const paidRow = await db
    .select({
      paid: sql<number>`coalesce(sum(${payments.amountSen}), 0)`,
    })
    .from(payments)
    .where(
      and(
        eq(payments.invoiceId, row.invoiceId),
        eq(payments.status, 'succeeded'),
      ),
    )
    .get()

  const paidSen = Number(paidRow?.paid ?? 0)
  const { invoiceId: _invoiceId, ...detail } = row

  return {
    ...detail,
    outstandingSen: Math.max(row.invoiceAmountSen - paidSen, 0),
  }
}

export async function voidReceipt(env: Env, uuid: string) {
  const db = createDb(env.DB)
  const row = await db
    .select({ id: receipts.id, voidedAt: receipts.voidedAt })
    .from(receipts)
    .where(eq(receipts.uuid, uuid))
    .get()

  if (!row) return { error: 'NOT_FOUND' as const }
  if (row.voidedAt) return { error: 'ALREADY_VOID' as const }

  await db
    .update(receipts)
    .set({ voidedAt: new Date().toISOString() })
    .where(eq(receipts.id, row.id))

  return { ok: true as const }
}
