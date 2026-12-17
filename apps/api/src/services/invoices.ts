import { and, desc, eq, inArray, sql } from 'drizzle-orm'
import {
  creditLedger,
  createDb,
  files,
  invoiceLines,
  invoices,
  notificationTemplates,
  notifications,
  packages,
  payments,
  receipts,
  students,
  users,
} from '@cqms/db'
import type { Env } from '../types'
import { queueInvoiceIssuedNotification } from './notifications'
import { modelUuid } from '@cqms/shared'

export interface InvoiceListFilters {
  periodMonth?: string
  status?: string
  studentUuid?: string
  q?: string
  page: number
  perPage: number
}

function paidAmountSql() {
  return sql<number>`coalesce((
    select coalesce(sum(p.amount_sen), 0)
    from payments p
    where p.invoice_id = invoices.id and p.status = 'succeeded'
  ), 0)`
}

export async function listInvoices(env: Env, filters: InvoiceListFilters) {
  const db = createDb(env.DB)
  const conditions = []
  let selectedStudentName: string | null = null

  if (filters.periodMonth) {
    conditions.push(eq(invoices.periodMonth, filters.periodMonth))
  }
  if (filters.status) {
    conditions.push(eq(invoices.status, filters.status as never))
  }
  if (filters.studentUuid) {
    const student = await db
      .select({ id: students.id, name: users.name })
      .from(students)
      .innerJoin(users, eq(students.userId, users.id))
      .where(eq(students.uuid, filters.studentUuid))
      .get()
    if (student) {
      conditions.push(eq(invoices.studentId, student.id))
      selectedStudentName = student.name
    } else {
      conditions.push(sql`1 = 0`)
    }
  }
  if (filters.q?.trim()) {
    const search = `%${filters.q.trim()}%`
    conditions.push(
      sql`(${users.name} like ${search} or ${users.phone} like ${search} or ${users.email} like ${search})`,
    )
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined
  const offset = (filters.page - 1) * filters.perPage

  const summaryRows = await db
    .select({
      status: invoices.status,
      count: sql<number>`count(*)`,
      amountSen: sql<number>`coalesce(sum(${invoices.amountSen}), 0)`,
    })
    .from(invoices)
    .innerJoin(students, eq(invoices.studentId, students.id))
    .innerJoin(users, eq(students.userId, users.id))
    .where(where)
    .groupBy(invoices.status)
    .all()

  const paidRow = await db
    .select({
      paidSen: sql<number>`coalesce(sum(${payments.amountSen}), 0)`,
    })
    .from(invoices)
    .innerJoin(students, eq(invoices.studentId, students.id))
    .innerJoin(users, eq(students.userId, users.id))
    .innerJoin(
      payments,
      and(
        eq(payments.invoiceId, invoices.id),
        eq(payments.status, 'succeeded'),
      ),
    )
    .where(where)
    .get()

  const statusSummary = new Map(
    summaryRows.map((row) => [row.status, row]),
  )
  const total = summaryRows.reduce((sum, row) => sum + Number(row.count), 0)
  const nonVoidAmount = summaryRows
    .filter((row) => row.status !== 'void')
    .reduce((sum, row) => sum + Number(row.amountSen), 0)
  const paidSen = Number(paidRow?.paidSen ?? 0)

  const rows = await db
    .select({
      id: invoices.id,
      uuid: invoices.uuid,
      studentUuid: students.uuid,
      studentName: users.name,
      periodMonth: invoices.periodMonth,
      packageCode: invoices.packageCode,
      amountSen: invoices.amountSen,
      carryforwardCredit: invoices.carryforwardCredit,
      status: invoices.status,
      issuedAt: invoices.issuedAt,
      dueDate: invoices.dueDate,
      paidSen: paidAmountSql(),
      outstandingSen: sql<number>`case
        when ${invoices.status} = 'void' then 0
        else max(${invoices.amountSen} - ${paidAmountSql()}, 0)
      end`,
    })
    .from(invoices)
    .innerJoin(students, eq(invoices.studentId, students.id))
    .innerJoin(users, eq(students.userId, users.id))
    .where(where)
    .orderBy(desc(invoices.issuedAt), desc(invoices.id))
    .limit(filters.perPage)
    .offset(offset)
    .all()

  return {
    items: rows,
    studentName: selectedStudentName,
    summary: {
      total,
      unpaid: Number(statusSummary.get('unpaid')?.count ?? 0),
      partial: Number(statusSummary.get('partial')?.count ?? 0),
      paid: Number(statusSummary.get('paid')?.count ?? 0),
      void: Number(statusSummary.get('void')?.count ?? 0),
      totalAmountSen: nonVoidAmount,
      paidSen,
      outstandingSen: Math.max(nonVoidAmount - paidSen, 0),
    },
    pagination: {
      page: filters.page,
      perPage: filters.perPage,
      total,
      totalPages: Math.max(1, Math.ceil(total / filters.perPage)),
    },
  }
}

export async function getInvoiceDetail(env: Env, uuid: string) {
  const db = createDb(env.DB)
  const invoice = await db
    .select({
      id: invoices.id,
      uuid: invoices.uuid,
      studentUuid: students.uuid,
      studentName: users.name,
      studentPhone: users.phone,
      periodMonth: invoices.periodMonth,
      packageId: invoices.packageId,
      packageCode: invoices.packageCode,
      packageName: packages.name,
      amountSen: invoices.amountSen,
      carryforwardCredit: invoices.carryforwardCredit,
      status: invoices.status,
      issuedAt: invoices.issuedAt,
      dueDate: invoices.dueDate,
      voidedAt: invoices.voidedAt,
      voidReason: invoices.voidReason,
      paidSen: paidAmountSql(),
    })
    .from(invoices)
    .innerJoin(students, eq(invoices.studentId, students.id))
    .innerJoin(users, eq(students.userId, users.id))
    .leftJoin(packages, eq(packages.id, invoices.packageId))
    .where(eq(invoices.uuid, uuid))
    .get()

  if (!invoice) return null

  const [lines, paymentRows] = await Promise.all([
    db
      .select()
      .from(invoiceLines)
      .where(eq(invoiceLines.invoiceId, invoice.id))
      .all(),
    db
      .select({
        id: payments.id,
        uuid: payments.uuid,
        amountSen: payments.amountSen,
        method: payments.method,
        vendor: payments.vendor,
        vendorReference: payments.vendorReference,
        vendorUrl: payments.vendorUrl,
        status: payments.status,
        proofFileUuid: files.uuid,
        proofObjectKey: files.objectKey,
        receiptUuid: receipts.uuid,
        receiptNumber: receipts.receiptNumber,
        paidAt: payments.paidAt,
        createdAt: payments.createdAt,
      })
      .from(payments)
      .leftJoin(files, eq(payments.proofFileId, files.id))
      .leftJoin(receipts, eq(receipts.paymentId, payments.id))
      .where(eq(payments.invoiceId, invoice.id))
      .orderBy(desc(payments.createdAt))
      .all(),
  ])

  const paidSen = Number(invoice.paidSen ?? 0)
  const outstandingSen =
    invoice.status === 'void'
      ? 0
      : Math.max(invoice.amountSen - paidSen, 0)

  return { ...invoice, paidSen, outstandingSen, lines, payments: paymentRows }
}

export async function voidInvoice(
  env: Env,
  uuid: string,
  reason: string,
  _actorId: number,
) {
  const db = createDb(env.DB)
  const invoice = await db
    .select({ id: invoices.id, status: invoices.status })
    .from(invoices)
    .where(eq(invoices.uuid, uuid))
    .get()

  if (!invoice) return { error: 'NOT_FOUND' as const }
  if (invoice.status === 'void') return { error: 'ALREADY_VOID' as const }
  if (invoice.status === 'paid') return { error: 'INVOICE_PAID' as const }

  const now = new Date().toISOString()

  await db
    .update(invoices)
    .set({
      status: 'void',
      voidedAt: now,
      voidReason: reason,
      updatedAt: now,
    })
    .where(eq(invoices.id, invoice.id))

  return { ok: true as const }
}

export async function changeInvoicePackage(
  env: Env,
  uuid: string,
  packageCode: string,
) {
  const db = createDb(env.DB)
  const invoice = await db
    .select({
      id: invoices.id,
      status: invoices.status,
    })
    .from(invoices)
    .where(eq(invoices.uuid, uuid))
    .get()

  if (!invoice) return { error: 'NOT_FOUND' as const }
  if (invoice.status === 'void') return { error: 'INVOICE_VOID' as const }
  if (invoice.status === 'paid') return { error: 'INVOICE_PAID' as const }

  const pkg = await db
    .select()
    .from(packages)
    .where(eq(packages.code, packageCode.trim()))
    .get()

  if (!pkg) return { error: 'PACKAGE_NOT_FOUND' as const }
  if (pkg.status !== 'active') return { error: 'PACKAGE_INACTIVE' as const }

  const paidRow = await db
    .select({
      paidSen: sql<number>`coalesce(sum(${payments.amountSen}), 0)`,
    })
    .from(payments)
    .where(
      and(
        eq(payments.invoiceId, invoice.id),
        eq(payments.status, 'succeeded'),
      ),
    )
    .get()
  const paidSen = Number(paidRow?.paidSen ?? 0)

  if (paidSen > pkg.priceSen) {
    return { error: 'AMOUNT_BELOW_PAID' as const }
  }

  const now = new Date().toISOString()
  const status =
    pkg.priceSen === 0 || paidSen >= pkg.priceSen
      ? 'paid'
      : paidSen > 0
        ? 'partial'
        : 'unpaid'
  const metadata = JSON.stringify({
    packageId: pkg.id,
    packageCode: pkg.code,
    credit: pkg.credit,
    creditHour: pkg.creditHour,
  })

  await db
    .update(invoices)
    .set({
      packageId: pkg.id,
      packageCode: pkg.code,
      amountSen: pkg.priceSen,
      status,
      updatedAt: now,
    })
    .where(eq(invoices.id, invoice.id))

  const pendingBayarcash = await db
    .select({ id: payments.id, data: payments.data })
    .from(payments)
    .where(
      and(
        eq(payments.invoiceId, invoice.id),
        eq(payments.method, 'bayarcash'),
        eq(payments.status, 'pending'),
      ),
    )
    .all()

  if (pendingBayarcash.length > 0) {
    await db
      .update(payments)
      .set({ status: 'failed', updatedAt: now })
      .where(
        and(
          eq(payments.invoiceId, invoice.id),
          eq(payments.method, 'bayarcash'),
          eq(payments.status, 'pending'),
        ),
      )

    if (env.BAYARCASH_TOKEN) {
      const baseUrl = (
        env.BAYARCASH_BASE_URL || 'https://api.console.bayar.cash/v3'
      ).replace(/\/$/, '')
      for (const pending of pendingBayarcash) {
        let intentId: string | null = null
        try {
          const parsed = JSON.parse(pending.data || '{}') as {
            bayarcash?: { intentId?: string | null }
          }
          intentId = parsed.bayarcash?.intentId ?? null
        } catch {
          intentId = null
        }
        if (!intentId) continue
        await fetch(
          `${baseUrl}/payment-intents/${encodeURIComponent(intentId)}`,
          {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${env.BAYARCASH_TOKEN}` },
          },
        ).catch(() => null)
      }
    }
  }

  const packageLine = await db
    .select({ id: invoiceLines.id })
    .from(invoiceLines)
    .where(
      and(
        eq(invoiceLines.invoiceId, invoice.id),
        eq(invoiceLines.type, 'package'),
      ),
    )
    .get()

  if (packageLine) {
    await db
      .update(invoiceLines)
      .set({
        description: pkg.name,
        amountSen: pkg.priceSen,
        quantity: 1,
        metadata,
      })
      .where(eq(invoiceLines.id, packageLine.id))
  } else {
    await db.insert(invoiceLines).values({
      invoiceId: invoice.id,
      type: 'package',
      description: pkg.name,
      amountSen: pkg.priceSen,
      quantity: 1,
      metadata,
      createdAt: now,
    })
  }

  return {
    ok: true as const,
    packageCode: pkg.code,
    packageName: pkg.name,
    amountSen: pkg.priceSen,
    status,
  }
}

async function insertInvoiceForStudent(
  env: Env,
  input: {
    studentId: number
    pkg: typeof packages.$inferSelect
    periodMonth: string
    carryforwardCredit: number
    actorId: number
    now: string
  },
) {
  const db = createDb(env.DB)
  const { pkg, periodMonth, carryforwardCredit, actorId, now } = input
  const uuid = modelUuid('invoices')
  const status = pkg.priceSen === 0 ? 'paid' : 'unpaid'

  const inserted = await db
    .insert(invoices)
    .values({
      uuid,
      studentId: input.studentId,
      periodMonth,
      packageId: pkg.id,
      packageCode: pkg.code,
      amountSen: pkg.priceSen,
      carryforwardCredit,
      status,
      issuedAt: now,
      dueDate: null,
      createdBy: actorId,
      createdAt: now,
      updatedAt: now,
    })
    .returning({ id: invoices.id })

  const invoiceRow = inserted[0]

  if (invoiceRow) {
    await db.insert(invoiceLines).values({
      invoiceId: invoiceRow.id,
      type: 'package',
      description: pkg.name,
      amountSen: pkg.priceSen,
      quantity: 1,
      metadata: JSON.stringify({
        packageId: pkg.id,
        packageCode: pkg.code,
        credit: pkg.credit,
        creditHour: pkg.creditHour,
      }),
      createdAt: now,
    })

    if (carryforwardCredit > 0) {
      await db.insert(invoiceLines).values({
        invoiceId: invoiceRow.id,
        type: 'carry_forward',
        description: `Carry forward ${carryforwardCredit} credit`,
        amountSen: 0,
        quantity: 1,
        metadata: JSON.stringify({ credit: carryforwardCredit }),
        createdAt: now,
      })
    }
  }

  return { uuid, status }
}

function renderNotificationBody(
  template: string,
  variables: Record<string, string>,
) {
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key: string) =>
    key in variables ? variables[key]! : '',
  )
}

async function loadInvoiceIssuedTemplates(env: Env) {
  const db = createDb(env.DB)
  const rows = await db
    .select()
    .from(notificationTemplates)
    .where(
      and(
        eq(notificationTemplates.key, 'invoice.issued'),
        eq(notificationTemplates.channel, 'whatsapp'),
        eq(notificationTemplates.status, 'active'),
      ),
    )
    .all()
  const sorted = [...rows].sort((left, right) =>
    right.locale.localeCompare(left.locale),
  )
  return (locale: 'ms' | 'en') =>
    rows.find((row) => row.locale === locale) ?? sorted[0] ?? null
}

type InvoiceTemplateResolver = Awaited<
  ReturnType<typeof loadInvoiceIssuedTemplates>
>

async function queueInvoiceNotificationsBulk(
  env: Env,
  entries: Array<{
    invoiceUuid: string
    periodMonth: string
    amountSen: number
    studentName: string
    studentPhone: string
    locale: string
  }>,
  resolveTemplate: InvoiceTemplateResolver,
) {
  if (entries.length === 0) return
  const db = createDb(env.DB)
  const now = new Date().toISOString()
  const rows = []

  for (const entry of entries) {
    if (!entry.studentPhone?.trim()) continue
    const locale: 'ms' | 'en' = entry.locale === 'en' ? 'en' : 'ms'
    const template = resolveTemplate(locale)
    if (!template) continue
    const variables = {
      name: entry.studentName,
      period: entry.periodMonth,
      amount: (entry.amountSen / 100).toFixed(2),
      reference: entry.invoiceUuid.slice(0, 8),
    }
    rows.push({
      uuid: modelUuid('notifications'),
      recipient: entry.studentPhone,
      channel: 'whatsapp' as const,
      templateKey: 'invoice.issued',
      locale,
      payload: JSON.stringify({
        body: renderNotificationBody(template.body, variables),
        variables,
      }),
      idempotencyKey: `invoice-issued-${entry.invoiceUuid}`,
      refType: 'invoice',
      refId: entry.invoiceUuid,
      status: 'pending' as const,
      attempts: 0,
      periodMonth: entry.periodMonth,
      createdAt: now,
    })
  }

  for (let index = 0; index < rows.length; index += 6) {
    const chunk = rows.slice(index, index + 6)
    const inserted = await db
      .insert(notifications)
      .values(chunk)
      .onConflictDoNothing()
      .returning({ id: notifications.id })
    if (inserted.length === 0) continue
    const messages = inserted.map((row) => ({
      type: 'notification' as const,
      notificationId: row.id,
    }))
    for (let offset = 0; offset < messages.length; offset += 100) {
      const batch = messages.slice(offset, offset + 100).map((body) => ({ body }))
      await env.JOBS.sendBatch(batch).catch(() => null)
    }
  }
}

export function currentPeriodMonthKualaLumpur() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kuala_Lumpur',
    year: 'numeric',
    month: '2-digit',
  })
    .format(new Date())
    .slice(0, 7)
}

export async function ensureCurrentMonthInvoiceForStudent(
  env: Env,
  studentUuid: string,
  actorId: number,
) {
  const db = createDb(env.DB)
  const student = await db
    .select({
      id: students.id,
      status: students.status,
      currentPackageId: students.currentPackageId,
      defaultPackageId: students.defaultPackageId,
    })
    .from(students)
    .where(eq(students.uuid, studentUuid))
    .get()

  if (!student || student.status !== 'active') {
    return { skipped: true as const, invoiceUuid: null }
  }

  const packageId = student.currentPackageId ?? student.defaultPackageId
  if (!packageId) return { skipped: true as const, invoiceUuid: null }

  const periodMonth = currentPeriodMonthKualaLumpur()
  const existing = await db
    .select({ id: invoices.id })
    .from(invoices)
    .where(
      and(
        eq(invoices.studentId, student.id),
        eq(invoices.periodMonth, periodMonth),
      ),
    )
    .get()

  if (existing) {
    return { skipped: true as const, invoiceUuid: null }
  }

  const pkg = await db
    .select()
    .from(packages)
    .where(eq(packages.id, packageId))
    .get()
  if (!pkg) return { skipped: true as const, invoiceUuid: null }

  const carryRow = await db
    .select({
      total: sql<number>`coalesce(sum(${creditLedger.delta}), 0)`,
    })
    .from(creditLedger)
    .where(
      and(
        eq(creditLedger.studentId, student.id),
        eq(creditLedger.periodMonth, periodMonth),
        eq(creditLedger.reason, 'carry_forward'),
      ),
    )
    .get()

  const carryforwardCredit = Math.max(0, Number(carryRow?.total ?? 0))
  const created = await insertInvoiceForStudent(env, {
    studentId: student.id,
    pkg,
    periodMonth,
    carryforwardCredit,
    actorId,
    now: new Date().toISOString(),
  })
  await queueInvoiceIssuedNotification(env, created.uuid)

  return { skipped: false as const, invoiceUuid: created.uuid }
}

export async function generateInvoices(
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
      currentPackageId: students.currentPackageId,
      defaultPackageId: students.defaultPackageId,
      studentName: users.name,
      studentPhone: users.phone,
      studentLocale: users.locale,
    })
    .from(students)
    .innerJoin(users, eq(students.userId, users.id))
    .where(and(...conditions))
    .all()
  const resolveInvoiceTemplate = await loadInvoiceIssuedTemplates(env)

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

  const existingRows = await db
    .select({ studentId: invoices.studentId })
    .from(invoices)
    .where(eq(invoices.periodMonth, input.periodMonth))
    .all()
  const existingStudents = new Set(existingRows.map((row) => row.studentId))

  const carryRows = await db
    .select({
      studentId: creditLedger.studentId,
      total: sql<number>`coalesce(sum(${creditLedger.delta}), 0)`,
    })
    .from(creditLedger)
    .where(
      and(
        eq(creditLedger.periodMonth, input.periodMonth),
        eq(creditLedger.reason, 'carry_forward'),
      ),
    )
    .groupBy(creditLedger.studentId)
    .all()
  const carryMap = new Map(
    carryRows.map((row) => [row.studentId, Number(row.total)]),
  )

  const now = new Date().toISOString()
  let generated = 0
  let skippedExisting = 0
  let skippedNoPackage = 0
  let totalAmountSen = 0
  let totalCarryforwardCredit = 0
  const notificationEntries: Array<{
    invoiceUuid: string
    periodMonth: string
    amountSen: number
    studentName: string
    studentPhone: string
    locale: string
  }> = []

  for (const student of studentRows) {
    if (existingStudents.has(student.id)) {
      skippedExisting += 1
      continue
    }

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

    const carryforwardCredit = Math.max(0, carryMap.get(student.id) ?? 0)
    const created = await insertInvoiceForStudent(env, {
      studentId: student.id,
      pkg,
      periodMonth: input.periodMonth,
      carryforwardCredit,
      actorId,
      now,
    })

    generated += 1
    totalAmountSen += pkg.priceSen
    totalCarryforwardCredit += carryforwardCredit
    notificationEntries.push({
      invoiceUuid: created.uuid,
      periodMonth: input.periodMonth,
      amountSen: pkg.priceSen,
      studentName: student.studentName,
      studentPhone: student.studentPhone,
      locale: student.studentLocale,
    })
  }

  await queueInvoiceNotificationsBulk(
    env,
    notificationEntries,
    resolveInvoiceTemplate,
  )

  return {
    periodMonth: input.periodMonth,
    totalStudents: studentRows.length,
    generated,
    skippedExisting,
    skippedNoPackage,
    totalAmountSen,
    totalCarryforwardCredit,
  }
}
