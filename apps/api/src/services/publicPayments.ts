import { and, desc, eq, isNull, sql } from 'drizzle-orm'
import {
  createDb,
  invoices,
  packages,
  payments,
  receipts,
  students,
  users,
} from '@cqms/db'
import { constantTimeEqualHex, hmacSha256Hex } from '../lib/crypto'
import type { Env } from '../types'

export interface PublicInvoiceSummary {
  invoiceNumber: string
  studentName: string
  periodMonth: string
  packageName: string | null
  amountSen: number
  paidSen: number
  outstandingSen: number
  status: string
  dueDate: string | null
  receiptNumber: string | null
  receiptToken: string | null
  receiptUrl: string | null
  payment: {
    status: string
    createdAt: string
  } | null
  canPay: boolean
}

export interface PublicReceiptSummary {
  receiptNumber: string
  studentName: string
  studentPhone: string
  periodMonth: string
  packageName: string | null
  packageCode: string
  amountSen: number
  paidAt: string | null
  issuedAt: string
  status: string
  method: string
  invoiceNumber: string
  outstandingSen: number
  voidedAt: string | null
}

async function paymentLinkSignature(secret: string, invoiceUuid: string) {
  return hmacSha256Hex(secret, `payment-link:${invoiceUuid}`)
}

export async function createPaymentLink(env: Env, invoiceUuid: string) {
  if (!env.PAYMENT_LINK_SECRET) {
    return { error: 'PAYMENT_LINK_NOT_CONFIGURED' as const }
  }

  const db = createDb(env.DB)
  const invoice = await db
    .select({ id: invoices.id, uuid: invoices.uuid })
    .from(invoices)
    .where(eq(invoices.uuid, invoiceUuid))
    .get()

  if (!invoice) return { error: 'INVOICE_NOT_FOUND' as const }

  const signature = await paymentLinkSignature(
    env.PAYMENT_LINK_SECRET,
    invoice.uuid,
  )

  return {
    token: `${invoice.uuid}.${signature}`,
    url: `${env.APP_ORIGIN}/pay/${invoice.uuid}.${signature}`,
  }
}

export async function readPaymentToken(env: Env, token: string) {
  if (!env.PAYMENT_LINK_SECRET) return null

  const separator = token.lastIndexOf('.')
  if (separator <= 0) return null

  const invoiceUuid = token.slice(0, separator)
  const signature = token.slice(separator + 1).toLowerCase()

  if (!/^[0-9a-f]{64}$/.test(signature)) return null

  const expected = await paymentLinkSignature(
    env.PAYMENT_LINK_SECRET,
    invoiceUuid,
  )

  if (!constantTimeEqualHex(expected, signature)) return null

  return invoiceUuid
}

export async function getPublicInvoiceSummary(
  env: Env,
  invoiceUuid: string,
): Promise<PublicInvoiceSummary | null> {
  const db = createDb(env.DB)

  const invoice = await db
    .select({
      id: invoices.id,
      uuid: invoices.uuid,
      periodMonth: invoices.periodMonth,
      packageCode: invoices.packageCode,
      packageName: packages.name,
      amountSen: invoices.amountSen,
      status: invoices.status,
      dueDate: invoices.dueDate,
      studentName: users.name,
    })
    .from(invoices)
    .innerJoin(students, eq(invoices.studentId, students.id))
    .innerJoin(users, eq(students.userId, users.id))
    .leftJoin(packages, eq(packages.id, invoices.packageId))
    .where(eq(invoices.uuid, invoiceUuid))
    .get()

  if (!invoice) return null

  const paidRow = await db
    .select({
      paid: sql<number>`coalesce(sum(${payments.amountSen}), 0)`,
    })
    .from(payments)
    .where(
      and(
        eq(payments.invoiceId, invoice.id),
        eq(payments.status, 'succeeded'),
      ),
    )
    .get()

  const latestPayment = await db
    .select({
      status: payments.status,
      createdAt: payments.createdAt,
    })
    .from(payments)
    .where(
      and(
        eq(payments.invoiceId, invoice.id),
        eq(payments.method, 'bayarcash'),
      ),
    )
    .orderBy(desc(payments.createdAt))
    .get()

  const paidSen = Number(paidRow?.paid ?? 0)
  const outstandingSen = Math.max(invoice.amountSen - paidSen, 0)

  const receipt = await db
    .select({ receiptNumber: receipts.receiptNumber, uuid: receipts.uuid })
    .from(receipts)
    .where(
      and(
        eq(receipts.invoiceId, invoice.id),
        isNull(receipts.voidedAt),
      ),
    )
    .orderBy(desc(receipts.id))
    .get()

  const receiptToken =
    receipt && env.PAYMENT_LINK_SECRET
      ? `${receipt.uuid}.${await receiptLinkSignature(
          env.PAYMENT_LINK_SECRET,
          receipt.uuid,
        )}`
      : null

  return {
    invoiceNumber: `INV-${invoice.uuid
      .replaceAll('-', '')
      .slice(-8)
      .toUpperCase()}`,
    studentName: invoice.studentName,
    periodMonth: invoice.periodMonth,
    packageName: invoice.packageName ?? invoice.packageCode,
    amountSen: invoice.amountSen,
    paidSen,
    outstandingSen,
    status: invoice.status,
    dueDate: invoice.dueDate,
    receiptNumber: receipt?.receiptNumber ?? null,
    receiptToken,
    receiptUrl: receiptToken ? `${env.APP_ORIGIN}/r/${receiptToken}` : null,
    payment: latestPayment
      ? { status: latestPayment.status, createdAt: latestPayment.createdAt }
      : null,
    canPay: invoice.status !== 'void' && outstandingSen > 0,
  }
}

async function receiptLinkSignature(secret: string, receiptUuid: string) {
  return hmacSha256Hex(secret, `receipt-link:${receiptUuid}`)
}

export async function createReceiptPaymentLink(
  env: Env,
  receiptUuid: string,
) {
  if (!env.PAYMENT_LINK_SECRET) {
    return { error: 'PAYMENT_LINK_NOT_CONFIGURED' as const }
  }

  const db = createDb(env.DB)
  const receipt = await db
    .select({
      uuid: receipts.uuid,
      voidedAt: receipts.voidedAt,
    })
    .from(receipts)
    .where(eq(receipts.uuid, receiptUuid))
    .get()

  if (!receipt) return { error: 'RECEIPT_NOT_FOUND' as const }
  if (receipt.voidedAt) return { error: 'RECEIPT_VOID' as const }

  const signature = await receiptLinkSignature(
    env.PAYMENT_LINK_SECRET,
    receipt.uuid,
  )

  return {
    token: `${receipt.uuid}.${signature}`,
    url: `${env.APP_ORIGIN}/r/${receipt.uuid}.${signature}`,
  }
}

export async function readReceiptToken(env: Env, token: string) {
  if (!env.PAYMENT_LINK_SECRET) return null

  const separator = token.lastIndexOf('.')
  if (separator <= 0) return null

  const receiptUuid = token.slice(0, separator)
  const signature = token.slice(separator + 1).toLowerCase()

  if (!/^[0-9a-f]{64}$/.test(signature)) return null

  const expected = await receiptLinkSignature(
    env.PAYMENT_LINK_SECRET,
    receiptUuid,
  )

  if (!constantTimeEqualHex(expected, signature)) return null

  return receiptUuid
}

export async function getPublicReceiptSummary(
  env: Env,
  receiptUuid: string,
): Promise<PublicReceiptSummary | null> {
  const db = createDb(env.DB)

  const row = await db
    .select({
      receiptNumber: receipts.receiptNumber,
      amountSen: receipts.amountSen,
      periodMonth: receipts.periodMonth,
      issuedAt: receipts.issuedAt,
      voidedAt: receipts.voidedAt,
      paidAt: payments.paidAt,
      status: payments.status,
      method: payments.method,
      invoiceId: invoices.id,
      invoiceUuid: invoices.uuid,
      invoiceAmountSen: invoices.amountSen,
      packageCode: invoices.packageCode,
      packageName: packages.name,
      studentName: users.name,
      studentPhone: users.phone,
    })
    .from(receipts)
    .innerJoin(payments, eq(receipts.paymentId, payments.id))
    .innerJoin(invoices, eq(payments.invoiceId, invoices.id))
    .innerJoin(students, eq(invoices.studentId, students.id))
    .innerJoin(users, eq(students.userId, users.id))
    .leftJoin(packages, eq(packages.id, invoices.packageId))
    .where(eq(receipts.uuid, receiptUuid))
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

  return {
    receiptNumber: row.receiptNumber,
    studentName: row.studentName,
    studentPhone: row.studentPhone,
    periodMonth: row.periodMonth,
    packageName: row.packageName,
    packageCode: row.packageCode,
    amountSen: row.amountSen,
    paidAt: row.paidAt,
    issuedAt: row.issuedAt,
    status: row.status,
    method: row.method,
    invoiceNumber: `INV-${row.invoiceUuid
      .replaceAll('-', '')
      .slice(-8)
      .toUpperCase()}`,
    outstandingSen: Math.max(row.invoiceAmountSen - paidSen, 0),
    voidedAt: row.voidedAt,
  }
}
