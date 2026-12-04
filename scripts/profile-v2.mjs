#!/usr/bin/env node
/**
 * Profile v2 source data before migration.
 *
 * Usage:
 *   npm run migrate:v2-profile
 *   npm run migrate:v2-profile -- --json
 */

import mysql from 'mysql2/promise'

const host = process.env.V2_DB_HOST ?? '127.0.0.1'
const user = process.env.V2_DB_USER ?? 'root'
const password = process.env.V2_DB_PASS ?? 'root'
const database = process.env.V2_DB_NAME ?? 'cqms'

const connection = await mysql.createConnection({
  host,
  user,
  password,
  database,
  dateStrings: true,
})

const one = async (sql) => {
  const [rows] = await connection.query(sql)
  return rows[0] ?? {}
}

const counts = {}
for (const table of [
  'user',
  'teacher',
  'teacher_schedule',
  'student',
  'class',
  'lesson',
  'canceled_class',
  'lesson_update_request',
  'packages',
  'modules',
  'student_credit',
  'invoice',
  'receipt',
  'payout',
  'tickets',
  'ticket_responses',
  'inform_log',
]) {
  const row = await one(`SELECT COUNT(*) AS n FROM \`${table}\``)
  counts[table] = Number(row.n)
}

const lessonDuplicates = await one(`
  SELECT COUNT(*) AS n FROM (
    SELECT class_id, date, COUNT(*) AS c
    FROM lesson GROUP BY class_id, date HAVING c > 1
  ) x
`)
const invoiceDuplicates = await one(`
  SELECT COUNT(*) AS n FROM (
    SELECT student_id, DATE_FORMAT(month, '%Y-%m') AS m, COUNT(*) AS c
    FROM invoice GROUP BY student_id, m HAVING c > 1
  ) x
`)
const orphanLessons = await one(`
  SELECT COUNT(*) AS n FROM lesson l
  LEFT JOIN student s ON s.id = l.student_id
  WHERE s.id IS NULL
`)
const orphanInvoices = await one(`
  SELECT COUNT(*) AS n FROM invoice i
  LEFT JOIN student s ON s.id = i.student_id
  WHERE s.id IS NULL
`)
const orphanReceipts = await one(`
  SELECT COUNT(*) AS n FROM receipt r
  LEFT JOIN invoice i ON i.id = r.invoice_id
  WHERE i.id IS NULL
`)
const orphanCancellations = await one(`
  SELECT COUNT(*) AS n FROM canceled_class c
  LEFT JOIN class cl ON cl.id = c.class_id
  WHERE cl.id IS NULL
`)

const financials = await one(`
  SELECT
    (SELECT COALESCE(SUM(amount), 0) FROM invoice) AS invoice_amount,
    (SELECT COALESCE(SUM(amount_paid), 0) FROM receipt) AS receipt_paid,
    (SELECT COALESCE(SUM(payment_amount), 0) FROM payout WHERE LOWER(status) IN ('paid', 'half paid')) AS payout_paid
`)

const report = {
  generatedAt: new Date().toISOString(),
  source: { host, database },
  counts,
  duplicates: {
    lessonClassDate: Number(lessonDuplicates.n),
    invoiceStudentMonth: Number(invoiceDuplicates.n),
  },
  orphans: {
    lessonsMissingStudent: Number(orphanLessons.n),
    invoicesMissingStudent: Number(orphanInvoices.n),
    receiptsMissingInvoice: Number(orphanReceipts.n),
    cancellationsMissingClass: Number(orphanCancellations.n),
  },
  financials: {
    invoiceAmount: Number(financials.invoice_amount),
    receiptPaid: Number(financials.receipt_paid),
    payoutPaid: Number(financials.payout_paid),
  },
}

await connection.end()

if (process.argv.includes('--json')) {
  console.log(JSON.stringify(report, null, 2))
} else {
  console.log('v2 profile')
  console.log('counts:', report.counts)
  console.log('duplicates:', report.duplicates)
  console.log('orphans:', report.orphans)
  console.log('financials:', report.financials)
}
