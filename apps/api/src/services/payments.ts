import { and, desc, eq, like, sql } from 'drizzle-orm'
import {
  createDb,
  creditLedger,
  files,
  invoices,
  payments,
  payouts,
  receipts,
  students,
  users,
} from '@cqms/db'
import type { Env } from '../types'
import { constantTimeEqualHex, hmacSha256Hex } from '../lib/crypto'
import { recordAudit } from '../lib/audit'
import { createReceiptForPayment } from './receipts'
import { queuePaymentReceivedNotification } from './notifications'
import { modelUuid } from '@cqms/shared'

export const PAYMENT_METHODS = [
  'bayarcash',
  'billplz',
  'bank_transfer',
  'cash',
  'manual',
] as const
export const PAYMENT_STATUSES = [
  'pending',
  'succeeded',
  'failed',
  'refunded',
] as const

export type PaymentMethod = (typeof PAYMENT_METHODS)[number]
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number]

export interface PaymentListFilters {
  periodMonth?: string
  status?: string
  method?: string
  invoiceUuid?: string
  studentUuid?: string
  q?: string
  page: number
  perPage: number
}

const BAYARCASH_FPX_CHANNEL = 1
const BAYARCASH_INTENT_REUSE_MS = 45 * 60 * 1000

async function bayarcashChecksum(
  secret: string,
  fields: Record<string, string>,
) {
  const source = Object.keys(fields)
    .sort()
    .map((key) => (fields[key] ?? '').trim())
    .join('|')
  return hmacSha256Hex(secret, source)
}

async function invoiceOutstanding(env: Env, invoiceId: number) {
  const db = createDb(env.DB)
  const invoice = await db
    .select({ amountSen: invoices.amountSen })
    .from(invoices)
    .where(eq(invoices.id, invoiceId))
    .get()
  if (!invoice) return null

  const paidRow = await db
    .select({
      paid: sql<number>`coalesce(sum(${payments.amountSen}), 0)`,
    })
    .from(payments)
    .where(
      and(
        eq(payments.invoiceId, invoiceId),
        eq(payments.status, 'succeeded'),
      ),
    )
    .get()

  return Math.max(invoice.amountSen - Number(paidRow?.paid ?? 0), 0)
}

async function recalculateInvoiceStatus(env: Env, invoiceId: number) {
  const db = createDb(env.DB)
  const invoice = await db
    .select({ amountSen: invoices.amountSen, status: invoices.status })
    .from(invoices)
    .where(eq(invoices.id, invoiceId))
    .get()

  if (!invoice || invoice.status === 'void') return

  const paidRow = await db
    .select({
      paid: sql<number>`coalesce(sum(${payments.amountSen}), 0)`,
    })
    .from(payments)
    .where(
      and(
        eq(payments.invoiceId, invoiceId),
        eq(payments.status, 'succeeded'),
      ),
    )
    .get()

  const paid = Number(paidRow?.paid ?? 0)
  const status =
    paid >= invoice.amountSen ? 'paid' : paid > 0 ? 'partial' : 'unpaid'

  await db
    .update(invoices)
    .set({ status, updatedAt: new Date().toISOString() })
    .where(eq(invoices.id, invoiceId))
}

export async function listPayments(env: Env, filters: PaymentListFilters) {
  const db = createDb(env.DB)
  const conditions = []

  if (filters.periodMonth) {
    conditions.push(eq(payments.periodMonth, filters.periodMonth))
  }
  if (filters.status) {
    conditions.push(eq(payments.status, filters.status as never))
  }
  if (filters.method) {
    conditions.push(eq(payments.method, filters.method as never))
  }
  if (filters.invoiceUuid) {
    const invoice = await db
      .select({ id: invoices.id })
      .from(invoices)
      .where(eq(invoices.uuid, filters.invoiceUuid))
      .get()
    if (invoice) conditions.push(eq(payments.invoiceId, invoice.id))
  }
  if (filters.studentUuid) {
    const student = await db
      .select({ id: students.id })
      .from(students)
      .where(eq(students.uuid, filters.studentUuid))
      .get()
    if (student) conditions.push(eq(payments.studentId, student.id))
  }
  if (filters.q?.trim()) {
    const search = `%${filters.q.trim()}%`
    conditions.push(
      sql`(${users.name} like ${search} or ${payments.vendorReference} like ${search})`,
    )
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined
  const offset = (filters.page - 1) * filters.perPage

  const totalRow = await db
    .select({ count: sql<number>`count(*)` })
    .from(payments)
    .innerJoin(students, eq(payments.studentId, students.id))
    .innerJoin(users, eq(students.userId, users.id))
    .leftJoin(invoices, eq(payments.invoiceId, invoices.id))
    .where(where)
    .get()

  const rows = await db
    .select({
      id: payments.id,
      uuid: payments.uuid,
      studentUuid: students.uuid,
      studentName: users.name,
      invoiceUuid: invoices.uuid,
      invoicePeriodMonth: invoices.periodMonth,
      amountSen: payments.amountSen,
      method: payments.method,
      vendor: payments.vendor,
      vendorReference: payments.vendorReference,
      vendorUrl: payments.vendorUrl,
      status: payments.status,
      proofFileUuid: files.uuid,
      receiptUuid: receipts.uuid,
      periodMonth: payments.periodMonth,
      paidAt: payments.paidAt,
      createdAt: payments.createdAt,
    })
    .from(payments)
    .innerJoin(students, eq(payments.studentId, students.id))
    .innerJoin(users, eq(students.userId, users.id))
    .leftJoin(invoices, eq(payments.invoiceId, invoices.id))
    .leftJoin(files, eq(payments.proofFileId, files.id))
    .leftJoin(receipts, eq(receipts.paymentId, payments.id))
    .where(where)
    .orderBy(desc(payments.createdAt), desc(payments.id))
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

export async function getPaymentDetail(env: Env, uuid: string) {
  const db = createDb(env.DB)
  return db
    .select({
      id: payments.id,
      uuid: payments.uuid,
      studentUuid: students.uuid,
      studentName: users.name,
      invoiceUuid: invoices.uuid,
      amountSen: payments.amountSen,
      method: payments.method,
      vendor: payments.vendor,
      vendorReference: payments.vendorReference,
      vendorUrl: payments.vendorUrl,
      status: payments.status,
      proofFileUuid: files.uuid,
      receiptUuid: receipts.uuid,
      periodMonth: payments.periodMonth,
      paidAt: payments.paidAt,
      createdAt: payments.createdAt,
    })
    .from(payments)
    .innerJoin(students, eq(payments.studentId, students.id))
    .innerJoin(users, eq(students.userId, users.id))
    .leftJoin(invoices, eq(payments.invoiceId, invoices.id))
    .leftJoin(files, eq(payments.proofFileId, files.id))
    .leftJoin(receipts, eq(receipts.paymentId, payments.id))
    .where(eq(payments.uuid, uuid))
    .get()
}

export async function updatePaymentPaidDate(
  env: Env,
  uuid: string,
  paidAt: string,
  actorId: number,
  requestId?: string,
) {
  const db = createDb(env.DB)
  const payment = await db
    .select({
      id: payments.id,
      paidAt: payments.paidAt,
      periodMonth: payments.periodMonth,
    })
    .from(payments)
    .where(eq(payments.uuid, uuid))
    .get()

  if (!payment) return { error: 'NOT_FOUND' as const }

  const now = new Date().toISOString()
  await db
    .update(payments)
    .set({ paidAt, updatedAt: now })
    .where(eq(payments.id, payment.id))

  await recordAudit(env, {
    actorUserId: actorId,
    action: 'payment.paid_date.updated',
    entityType: 'payment',
    entityId: uuid,
    before: { paidAt: payment.paidAt },
    after: { paidAt },
    requestId,
    periodMonth: payment.periodMonth,
  }).catch(() => null)

  return { ok: true as const, paidAt }
}

export async function createManualPayment(
  env: Env,
  input: {
    invoiceUuid: string
    amountSen: number
    method: 'cash' | 'bank_transfer' | 'manual'
    paidAt?: string | null
    vendorReference?: string | null
    proofFileUuid?: string | null
  },
  actorId: number,
) {
  if (input.amountSen <= 0) return { error: 'INVALID_AMOUNT' as const }

  const db = createDb(env.DB)
  const invoice = await db
    .select()
    .from(invoices)
    .where(eq(invoices.uuid, input.invoiceUuid))
    .get()

  if (!invoice) return { error: 'INVOICE_NOT_FOUND' as const }
  if (invoice.status === 'void') return { error: 'INVOICE_VOID' as const }
  if (invoice.status === 'paid') return { error: 'INVOICE_PAID' as const }

  const outstanding = await invoiceOutstanding(env, invoice.id)
  if (outstanding == null) return { error: 'INVOICE_NOT_FOUND' as const }
  if (input.amountSen > outstanding) {
    return { error: 'OVERPAYMENT' as const, outstandingSen: outstanding }
  }

  let proofFileId: number | null = null
  if (input.proofFileUuid) {
    const proof = await db
      .select({ id: files.id, purpose: files.purpose, deletedAt: files.deletedAt })
      .from(files)
      .where(eq(files.uuid, input.proofFileUuid))
      .get()
    if (!proof || proof.deletedAt || proof.purpose !== 'payment_proof') {
      return { error: 'PROOF_NOT_FOUND' as const }
    }
    proofFileId = proof.id
  }

  const now = new Date().toISOString()
  const uuid = modelUuid('payments')

  await db.insert(payments).values({
    uuid,
    invoiceId: invoice.id,
    studentId: invoice.studentId,
    amountSen: input.amountSen,
    method: input.method,
    vendor: 'manual',
    vendorReference: input.vendorReference || null,
    status: 'succeeded',
    proofFileId,
    periodMonth: invoice.periodMonth,
    paidAt: input.paidAt || now,
    recordedBy: actorId,
    createdAt: now,
    updatedAt: now,
  })

  const payment = await db
    .select({ id: payments.id })
    .from(payments)
    .where(eq(payments.uuid, uuid))
    .get()

  await recalculateInvoiceStatus(env, invoice.id)

  const receipt = payment
    ? await createReceiptForPayment(env, {
        paymentId: payment.id,
        invoiceId: invoice.id,
        amountSen: input.amountSen,
        periodMonth: invoice.periodMonth,
        issuedBy: actorId,
      })
    : null

  await queuePaymentReceivedNotification(env, uuid)

  const updated = await db
    .select({ status: invoices.status })
    .from(invoices)
    .where(eq(invoices.id, invoice.id))
    .get()

  return {
    paymentUuid: uuid,
    invoiceStatus: updated?.status ?? invoice.status,
    receiptUuid: receipt?.receipt.uuid ?? null,
  }
}

export async function createBayarcashIntent(
  env: Env,
  invoiceUuid: string,
  options: { returnUrl: string; forceNew?: boolean },
) {
  if (
    !env.BAYARCASH_TOKEN ||
    !env.BAYARCASH_PORTAL_KEY ||
    !env.BAYARCASH_SECRET_KEY
  ) {
    return { error: 'BAYARCASH_NOT_CONFIGURED' as const }
  }

  const db = createDb(env.DB)
  const invoice = await db
    .select({
      id: invoices.id,
      uuid: invoices.uuid,
      studentId: invoices.studentId,
      periodMonth: invoices.periodMonth,
      packageCode: invoices.packageCode,
      amountSen: invoices.amountSen,
      status: invoices.status,
      studentName: users.name,
      studentEmail: users.email,
      studentPhone: users.phone,
    })
    .from(invoices)
    .innerJoin(students, eq(invoices.studentId, students.id))
    .innerJoin(users, eq(students.userId, users.id))
    .where(eq(invoices.uuid, invoiceUuid))
    .get()

  if (!invoice) return { error: 'INVOICE_NOT_FOUND' as const }
  if (invoice.status === 'void') return { error: 'INVOICE_VOID' as const }
  if (invoice.status === 'paid') return { error: 'INVOICE_PAID' as const }

  const existing = await db
    .select({
      id: payments.id,
      uuid: payments.uuid,
      vendorReference: payments.vendorReference,
      vendorUrl: payments.vendorUrl,
      amountSen: payments.amountSen,
      createdAt: payments.createdAt,
      data: payments.data,
    })
    .from(payments)
    .where(
      and(
        eq(payments.invoiceId, invoice.id),
        eq(payments.method, 'bayarcash'),
        eq(payments.status, 'pending'),
      ),
    )
    .orderBy(desc(payments.createdAt))
    .get()

  if (
    !options.forceNew &&
    existing?.vendorUrl &&
    Date.now() - new Date(existing.createdAt).getTime() <
      BAYARCASH_INTENT_REUSE_MS
  ) {
    return {
      paymentUuid: existing.uuid,
      orderNumber: existing.vendorReference ?? '',
      url: existing.vendorUrl,
      amountSen: existing.amountSen,
      existing: true,
    }
  }

  const outstanding = await invoiceOutstanding(env, invoice.id)
  if (!outstanding || outstanding <= 0) {
    return { error: 'INVOICE_PAID' as const }
  }

  const paymentUuid = modelUuid('payments')
  const orderNumber = `CQMS${paymentUuid.replaceAll('-', '').slice(-20)}`
  const amount = (outstanding / 100).toFixed(2)
  const payerName = invoice.studentName
  const payerEmail = invoice.studentEmail ?? 'no-reply@celikquran.com'
  const baseUrl = (
    env.BAYARCASH_BASE_URL || 'https://api.console.bayar.cash/v3'
  ).replace(/\/$/, '')

  const checksum = await bayarcashChecksum(env.BAYARCASH_SECRET_KEY, {
    payment_channel: String(BAYARCASH_FPX_CHANNEL),
    order_number: orderNumber,
    amount,
    payer_name: payerName,
    payer_email: payerEmail,
  })

  const response = await fetch(`${baseUrl}/payment-intents`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.BAYARCASH_TOKEN}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': paymentUuid,
    },
    body: JSON.stringify({
      payment_channel: BAYARCASH_FPX_CHANNEL,
      portal_key: env.BAYARCASH_PORTAL_KEY,
      order_number: orderNumber,
      amount,
      payer_name: payerName,
      payer_email: payerEmail,
      payer_telephone_number: invoice.studentPhone || undefined,
      return_url: options.returnUrl,
      callback_url: `${env.APP_ORIGIN}/api/v1/webhooks/bayarcash`,
      metadata: invoice.uuid,
      checksum,
    }),
  }).catch(() => null)

  const intent = response?.ok
    ? ((await response.json().catch(() => null)) as
        | { id?: string | number; url?: string }
        | null)
    : null

  if (!intent?.url) return { error: 'BAYARCASH_FAILED' as const }

  const now = new Date().toISOString()
  const data = JSON.stringify({
    bayarcash: {
      intentId: intent.id ? String(intent.id) : null,
      orderNumber,
    },
  })

  if (existing) {
    let existingIntentId: string | null = null
    try {
      const parsed = JSON.parse(existing.data || '{}') as {
        bayarcash?: { intentId?: string | null }
      }
      existingIntentId = parsed.bayarcash?.intentId ?? null
    } catch {
      existingIntentId = null
    }

    if (existingIntentId) {
      await fetch(
        `${baseUrl}/payment-intents/${encodeURIComponent(existingIntentId)}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${env.BAYARCASH_TOKEN}`,
          },
        },
      ).catch(() => null)
    }

    await db
      .update(payments)
      .set({ status: 'failed', updatedAt: now })
      .where(eq(payments.id, existing.id))
  }

  await db.insert(payments).values({
    uuid: paymentUuid,
    invoiceId: invoice.id,
    studentId: invoice.studentId,
    amountSen: outstanding,
    method: 'bayarcash',
    vendor: 'bayarcash',
    vendorReference: orderNumber,
    vendorUrl: intent.url,
    status: 'pending',
    periodMonth: invoice.periodMonth,
    recordedBy: null,
    createdAt: now,
    updatedAt: now,
    data,
  })

  return {
    paymentUuid,
    orderNumber,
    url: intent.url,
    amountSen: outstanding,
    existing: false,
  }
}

const BAYARCASH_CALLBACK_FIELDS = [
  'record_type',
  'transaction_id',
  'exchange_reference_number',
  'exchange_transaction_id',
  'order_number',
  'currency',
  'amount',
  'payer_name',
  'payer_email',
  'payer_bank_name',
  'status',
  'status_description',
  'datetime',
] as const

type BayarcashPaymentRow = typeof payments.$inferSelect

async function settleBayarcashPayment(
  env: Env,
  payment: BayarcashPaymentRow,
  input: { transactionId: string },
) {
  const db = createDb(env.DB)
  const now = new Date().toISOString()

  let data: Record<string, unknown> = {}
  try {
    const parsed = JSON.parse(payment.data || '{}')
    if (parsed && typeof parsed === 'object') {
      data = parsed as Record<string, unknown>
    }
  } catch {
    data = {}
  }

  await db
    .update(payments)
    .set({
      status: 'succeeded',
      paidAt: now,
      updatedAt: now,
      data: JSON.stringify({
        ...data,
        bayarcash: {
          ...((data.bayarcash as Record<string, unknown> | undefined) ?? {}),
          transactionId: input.transactionId,
          settledAt: now,
        },
      }),
    })
    .where(eq(payments.id, payment.id))

  if (!payment.invoiceId) return

  await recalculateInvoiceStatus(env, payment.invoiceId)
  await createReceiptForPayment(env, {
    paymentId: payment.id,
    invoiceId: payment.invoiceId,
    amountSen: payment.amountSen,
    periodMonth: payment.periodMonth,
    issuedBy: payment.recordedBy,
  })
  await queuePaymentReceivedNotification(env, payment.uuid)
}

export async function handleBayarcashWebhook(
  env: Env,
  fields: Record<string, string>,
) {
  if (!env.BAYARCASH_SECRET_KEY) {
    return { error: 'BAYARCASH_NOT_CONFIGURED' as const }
  }

  if (fields.record_type !== 'transaction') {
    return { ok: true as const, ignored: true }
  }

  const checksumFields: Record<string, string> = {}
  for (const key of BAYARCASH_CALLBACK_FIELDS) {
    checksumFields[key] = fields[key] ?? ''
  }

  const expected = await bayarcashChecksum(
    env.BAYARCASH_SECRET_KEY,
    checksumFields,
  )
  const received = (fields.checksum ?? '').toLowerCase()

  if (!received || !constantTimeEqualHex(expected, received)) {
    return { error: 'INVALID_SIGNATURE' as const }
  }

  const db = createDb(env.DB)
  const orderNumber = fields.order_number ?? ''
  const payment = await db
    .select()
    .from(payments)
    .where(
      and(
        eq(payments.vendorReference, orderNumber),
        eq(payments.method, 'bayarcash'),
      ),
    )
    .get()

  if (!payment) return { error: 'PAYMENT_NOT_FOUND' as const }

  const status = Number(fields.status ?? -1)

  if (status === 3) {
    if (payment.status === 'succeeded') {
      return { ok: true as const, alreadyProcessed: true }
    }

    const amountSen = Math.round(Number(fields.amount ?? 0) * 100)
    if (amountSen !== payment.amountSen) {
      return { error: 'AMOUNT_MISMATCH' as const }
    }

    await settleBayarcashPayment(env, payment, {
      transactionId: fields.transaction_id ?? '',
    })

    return { ok: true as const, alreadyProcessed: false }
  }

  if (status === 8 && payment.status === 'pending') {
    await db
      .update(payments)
      .set({ status: 'refunded', updatedAt: new Date().toISOString() })
      .where(eq(payments.id, payment.id))
    return { ok: true as const, refunded: true }
  }

  if (
    payment.status === 'pending' &&
    (status === 2 ||
      status === 4 ||
      status === 5 ||
      status === 7)
  ) {
    await db
      .update(payments)
      .set({ status: 'failed', updatedAt: new Date().toISOString() })
      .where(eq(payments.id, payment.id))
    return { ok: true as const, failed: true }
  }

  return { ok: true as const, ignored: true }
}

export async function getPaymentReconciliation(
  env: Env,
  periodMonth: string,
) {
  const db = createDb(env.DB)

  const invoiceRows = await db
    .select({
      status: invoices.status,
      count: sql<number>`count(*)`,
      amountSen: sql<number>`coalesce(sum(${invoices.amountSen}), 0)`,
    })
    .from(invoices)
    .where(eq(invoices.periodMonth, periodMonth))
    .groupBy(invoices.status)
    .all()

  const paymentRows = await db
    .select({
      status: payments.status,
      method: payments.method,
      count: sql<number>`count(*)`,
      amountSen: sql<number>`coalesce(sum(${payments.amountSen}), 0)`,
    })
    .from(payments)
    .where(eq(payments.periodMonth, periodMonth))
    .groupBy(payments.status, payments.method)
    .all()

  const invoiceMap = new Map(invoiceRows.map((row) => [row.status, row]))
  const invoiced = invoiceRows
    .filter((row) => row.status !== 'void')
    .reduce((sum, row) => sum + Number(row.amountSen), 0)
  const succeeded = paymentRows
    .filter((row) => row.status === 'succeeded')
    .reduce((sum, row) => sum + Number(row.amountSen), 0)
  const pending = paymentRows.filter((row) => row.status === 'pending')
  const failed = paymentRows.filter((row) => row.status === 'failed')

  const exceptions = await db
    .select({
      uuid: payments.uuid,
      studentName: users.name,
      invoiceUuid: invoices.uuid,
      method: payments.method,
      status: payments.status,
      amountSen: payments.amountSen,
      vendorReference: payments.vendorReference,
      createdAt: payments.createdAt,
    })
    .from(payments)
    .innerJoin(students, eq(payments.studentId, students.id))
    .innerJoin(users, eq(students.userId, users.id))
    .leftJoin(invoices, eq(payments.invoiceId, invoices.id))
    .where(
      and(
        eq(payments.periodMonth, periodMonth),
        sql`${payments.status} in ('pending', 'failed')`,
      ),
    )
    .orderBy(desc(payments.createdAt))
    .all()

  return {
    periodMonth,
    invoicedSen: invoiced,
    paidSen: succeeded,
    outstandingSen: Math.max(invoiced - succeeded, 0),
    invoiceCounts: {
      unpaid: Number(invoiceMap.get('unpaid')?.count ?? 0),
      partial: Number(invoiceMap.get('partial')?.count ?? 0),
      paid: Number(invoiceMap.get('paid')?.count ?? 0),
      void: Number(invoiceMap.get('void')?.count ?? 0),
    },
    paymentCounts: {
      pending: pending.reduce((sum, row) => sum + Number(row.count), 0),
      failed: failed.reduce((sum, row) => sum + Number(row.count), 0),
    },
    paymentAmounts: {
      pendingSen: pending.reduce((sum, row) => sum + Number(row.amountSen), 0),
      failedSen: failed.reduce((sum, row) => sum + Number(row.amountSen), 0),
    },
    collectionsByMethod: paymentRows
      .filter((row) => row.status === 'succeeded')
      .map((row) => ({
        method: row.method,
        count: Number(row.count),
        amountSen: Number(row.amountSen),
      })),
    exceptions,
  }
}

export async function getFinanceReport(env: Env, periodMonth: string) {
  const db = createDb(env.DB)

  const [invoiceRows, paymentRows, receiptRow, payoutRows, creditRows] =
    await Promise.all([
      db
        .select({
          status: invoices.status,
          count: sql<number>`count(*)`,
          amountSen: sql<number>`coalesce(sum(${invoices.amountSen}), 0)`,
        })
        .from(invoices)
        .where(eq(invoices.periodMonth, periodMonth))
        .groupBy(invoices.status)
        .all(),
      db
        .select({
          method: payments.method,
          status: payments.status,
          count: sql<number>`count(*)`,
          amountSen: sql<number>`coalesce(sum(${payments.amountSen}), 0)`,
        })
        .from(payments)
        .where(eq(payments.periodMonth, periodMonth))
        .groupBy(payments.method, payments.status)
        .all(),
      db
        .select({
          count: sql<number>`count(*)`,
          amountSen: sql<number>`coalesce(sum(${receipts.amountSen}), 0)`,
        })
        .from(receipts)
        .where(eq(receipts.periodMonth, periodMonth))
        .get(),
      db
        .select({
          status: payouts.status,
          count: sql<number>`count(*)`,
          amountSen: sql<number>`coalesce(sum(${payouts.amountSen}), 0)`,
        })
        .from(payouts)
        .where(eq(payouts.periodMonth, periodMonth))
        .groupBy(payouts.status)
        .all(),
      db
        .select({
          reason: creditLedger.reason,
          delta: sql<number>`coalesce(sum(${creditLedger.delta}), 0)`,
        })
        .from(creditLedger)
        .where(eq(creditLedger.periodMonth, periodMonth))
        .groupBy(creditLedger.reason)
        .all(),
    ])

  const invoiceMap = new Map(invoiceRows.map((row) => [row.status, row]))
  const payoutMap = new Map(payoutRows.map((row) => [row.status, row]))
  const creditMap = new Map(
    creditRows.map((row) => [row.reason, Number(row.delta)]),
  )
  const paidSen = paymentRows
    .filter((row) => row.status === 'succeeded')
    .reduce((sum, row) => sum + Number(row.amountSen), 0)
  const invoicedSen = invoiceRows
    .filter((row) => row.status !== 'void')
    .reduce((sum, row) => sum + Number(row.amountSen), 0)

  return {
    periodMonth,
    invoices: {
      issued: invoiceRows.reduce((sum, row) => sum + Number(row.count), 0),
      unpaid: Number(invoiceMap.get('unpaid')?.count ?? 0),
      partial: Number(invoiceMap.get('partial')?.count ?? 0),
      paid: Number(invoiceMap.get('paid')?.count ?? 0),
      void: Number(invoiceMap.get('void')?.count ?? 0),
      amountSen: invoicedSen,
    },
    collections: paymentRows
      .filter((row) => row.status === 'succeeded')
      .map((row) => ({
        method: row.method,
        count: Number(row.count),
        amountSen: Number(row.amountSen),
      })),
    collectedSen: paidSen,
    outstandingSen: Math.max(invoicedSen - paidSen, 0),
    receipts: {
      count: Number(receiptRow?.count ?? 0),
      amountSen: Number(receiptRow?.amountSen ?? 0),
    },
    payouts: {
      draft: Number(payoutMap.get('draft')?.count ?? 0),
      submitted: Number(payoutMap.get('submitted')?.count ?? 0),
      approved: Number(payoutMap.get('approved')?.count ?? 0),
      paid: Number(payoutMap.get('paid')?.count ?? 0),
      void: Number(payoutMap.get('void')?.count ?? 0),
      paidSen: Number(payoutMap.get('paid')?.amountSen ?? 0),
      pendingSen:
        Number(payoutMap.get('submitted')?.amountSen ?? 0) +
        Number(payoutMap.get('approved')?.amountSen ?? 0),
    },
    credits: {
      granted: Number(creditMap.get('monthly_grant') ?? 0),
      used: Math.abs(Number(creditMap.get('lesson_attended') ?? 0)),
      burned: Math.abs(Number(creditMap.get('burn') ?? 0)),
      carryForward: Number(creditMap.get('carry_forward') ?? 0),
      manualAdjustment: Number(creditMap.get('manual_adjustment') ?? 0),
    },
  }
}
