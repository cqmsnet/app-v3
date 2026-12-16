import { and, desc, eq, sql } from 'drizzle-orm'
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
  payment: {
    status: string
    createdAt: string
  } | null
  canPay: boolean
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
    .select({ receiptNumber: receipts.receiptNumber })
    .from(receipts)
    .where(eq(receipts.invoiceId, invoice.id))
    .orderBy(desc(receipts.id))
    .get()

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
    payment: latestPayment
      ? { status: latestPayment.status, createdAt: latestPayment.createdAt }
      : null,
    canPay: invoice.status !== 'void' && outstandingSen > 0,
  }
}
