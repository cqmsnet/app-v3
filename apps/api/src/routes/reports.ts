import { Hono, type Context, type Next } from 'hono'
import { z } from 'zod'
import { auditLog, createDb } from '@cqms/db'
import { errorResponse } from '../lib/errors'
import { ok } from '../lib/response'
import { requireRoles } from '../middleware/auth'
import { findInternalUserId } from '../services/auth'
import { getFinanceReport } from '../services/payments'
import {
  getDashboardKpis,
  getOperationalReport,
  getOperationsHealth,
  getPeopleClassReport,
} from '../services/reports'
import type { AppEnv } from '../types'

const monthQuerySchema = z.object({
  periodMonth: z.string().regex(/^\d{4}-\d{2}$/),
})

function csvEscape(value: unknown) {
  const text = String(value ?? '')
  if (/[",\n]/.test(text)) return `"${text.replaceAll('"', '""')}"`
  return text
}

function toCsv(rows: unknown[][]) {
  return rows.map((row) => row.map(csvEscape).join(',')).join('\n')
}

async function auditExport(
  env: AppEnv['Bindings'],
  actorId: number,
  report: string,
  periodMonth: string,
) {
  const db = createDb(env.DB)
  await db.insert(auditLog).values({
    actorUserId: actorId,
    action: 'report.export',
    entityType: 'report',
    entityId: report,
    periodMonth,
    at: new Date().toISOString(),
  })
}

export const reportRoutes = new Hono<AppEnv>()

reportRoutes.use('/reports', requireRoles('operations_admin', 'supervisor'))
reportRoutes.use('/reports/*', requireRoles('operations_admin', 'supervisor'))

const reportAdminOnly = async (c: Context<AppEnv>, next: Next) => {
  const roles = c.get('session')?.roles ?? []
  const isAdmin =
    roles.includes('super_admin') || roles.includes('operations_admin')
  if (!isAdmin) {
    return errorResponse(
      c,
      403,
      'FORBIDDEN',
      'errors.forbidden',
      'Anda tiada akses untuk tindakan ini.',
    )
  }
  await next()
}

reportRoutes.get('/reports/people-classes', reportAdminOnly, async (c) => {
  return ok(c, await getPeopleClassReport(c.env))
})

reportRoutes.get('/reports/dashboard', async (c) => {
  const parsed = monthQuerySchema.safeParse(c.req.query())
  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Bulan KPI tidak sah.',
    )
  }
  const kpis = await getDashboardKpis(c.env, parsed.data.periodMonth)
  const roles = c.get('session')?.roles ?? []
  const isAdmin =
    roles.includes('super_admin') || roles.includes('operations_admin')
  if (!isAdmin) {
    return ok(c, {
      ...kpis,
      invoices: { issued: 0, amountSen: 0 },
      payments: { collectedSen: 0, outstandingSen: 0 },
      payouts: { recorded: 0, pendingApprovals: 0 },
    })
  }
  return ok(c, kpis)
})

reportRoutes.get('/reports/operations', reportAdminOnly, async (c) => {
  const parsed = monthQuerySchema.safeParse(c.req.query())
  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Bulan laporan operasi tidak sah.',
    )
  }
  return ok(c, await getOperationalReport(c.env, parsed.data.periodMonth))
})

reportRoutes.get('/reports/operations-health', reportAdminOnly, async (c) => {
  const parsed = monthQuerySchema.safeParse(c.req.query())
  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Bulan kesihatan operasi tidak sah.',
    )
  }
  return ok(c, await getOperationsHealth(c.env, parsed.data.periodMonth))
})

reportRoutes.get('/reports/operations/export', reportAdminOnly, async (c) => {
  const parsed = monthQuerySchema.safeParse(c.req.query())
  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Bulan eksport tidak sah.',
    )
  }

  const report = await getOperationalReport(c.env, parsed.data.periodMonth)
  const rows: unknown[][] = [
    ['section', 'key', 'label', 'value'],
    ['students', 'active', 'Active students', report.people.summary.activeStudents],
    ['students', 'teachers', 'Active teachers', report.people.summary.activeTeachers],
    ['students', 'classes', 'Active classes', report.people.summary.activeClasses],
    ['lessons', 'total', 'Lessons', report.lessons.total],
    ['lessons', 'attended', 'Attended', report.lessons.attended],
    ['lessons', 'absent', 'Absent', report.lessons.absent],
    ['lessons', 'credit', 'Credit', report.lessons.credit],
  ]
  for (const row of report.cancellations) {
    rows.push([
      'cancellations',
      `${row.canceledBy}:${row.status}`,
      'Cancellations',
      row.count,
    ])
  }
  for (const row of report.teacherActivity) {
    rows.push([
      'teacher_activity',
      row.teacherCode,
      row.teacherName,
      `${row.lessonCount} lessons; ${row.credit} credit; last ${row.lastLessonDate ?? '-'}`,
    ])
  }
  for (const row of report.packages) {
    rows.push(['packages', row.packageCode, row.packageName, row.count])
  }
  rows.push([
    'missing_scores',
    'total',
    'Active classes without lesson this month',
    report.missingScores.length,
  ])

  const session = c.get('session')!
  const actorId = (await findInternalUserId(c.env, session.user.id)) ?? 0
  await auditExport(c.env, actorId, 'operations', parsed.data.periodMonth)

  return c.body(toCsv(rows), 200, {
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="operations-${parsed.data.periodMonth}.csv"`,
  })
})

reportRoutes.get('/reports/finance/export', reportAdminOnly, async (c) => {
  const parsed = monthQuerySchema.safeParse(c.req.query())
  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Bulan eksport tidak sah.',
    )
  }

  const report = await getFinanceReport(c.env, parsed.data.periodMonth)
  const rows: unknown[][] = [
    ['section', 'key', 'label', 'value'],
    ['invoices', 'issued', 'Invoices issued', report.invoices.issued],
    ['invoices', 'paid', 'Invoices paid', report.invoices.paid],
    ['invoices', 'partial', 'Invoices partial', report.invoices.partial],
    ['invoices', 'unpaid', 'Invoices unpaid', report.invoices.unpaid],
    ['invoices', 'amount', 'Invoiced sen', report.invoices.amountSen],
    ['collections', 'total', 'Collected sen', report.collectedSen],
    ['collections', 'outstanding', 'Outstanding sen', report.outstandingSen],
    ['receipts', 'count', 'Receipts issued', report.receipts.count],
    ['receipts', 'amount', 'Receipt amount sen', report.receipts.amountSen],
    ['payouts', 'paid', 'Payouts paid', report.payouts.paid],
    ['payouts', 'pending', 'Payouts pending sen', report.payouts.pendingSen],
    ['credits', 'granted', 'Credit granted', report.credits.granted],
    ['credits', 'used', 'Credit used', report.credits.used],
    ['credits', 'burned', 'Credit burned', report.credits.burned],
  ]
  for (const row of report.collections) {
    rows.push(['collections_by_method', row.method, row.method, row.amountSen])
  }

  const session = c.get('session')!
  const actorId = (await findInternalUserId(c.env, session.user.id)) ?? 0
  await auditExport(c.env, actorId, 'finance', parsed.data.periodMonth)

  return c.body(toCsv(rows), 200, {
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="finance-${parsed.data.periodMonth}.csv"`,
  })
})
