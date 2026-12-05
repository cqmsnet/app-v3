#!/usr/bin/env node
/**
 * Validate the v2 → v3 migration.
 *
 * Usage:
 *   npm run migrate:v2-validate
 *   npm run migrate:v2-validate -- --remote
 */

import { execFileSync } from 'node:child_process'
import mysql from 'mysql2/promise'

const remote = process.argv.includes('--remote')
const databaseName = remote ? 'cqms-v3-live-db' : 'cqms-dev'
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

const q = async (sql) => {
  const [rows] = await connection.query(sql)
  return rows
}
const num = (value) => Number(value ?? 0)

function d1(sql) {
  const args = [
    'wrangler',
    'd1',
    'execute',
    databaseName,
    remote ? '--remote' : '--local',
    '--config',
    'apps/api/wrangler.jsonc',
    '--command',
    sql,
    '--json',
  ]
  if (remote) args.push('--env', 'production')
  const output = execFileSync('npx', args, {
    encoding: 'utf8',
    maxBuffer: 100 * 1024 * 1024,
  })
  return JSON.parse(output)[0]?.results ?? []
}

const checks = []
const addCheck = (name, expected, actual, hard = true) => {
  const pass = String(expected) === String(actual)
  checks.push({ name, expected, actual, pass, hard })
}

const userExpected = await q('SELECT COUNT(*) AS n FROM user')
const userActual = d1(
  'SELECT COUNT(*) AS n FROM users WHERE legacy_id IS NOT NULL',
)
addCheck('users migrated', num(userExpected[0].n), num(userActual[0].n))

const lessonExpected = await q(`
  SELECT COUNT(*) AS n FROM lesson l
  JOIN class c ON c.id = l.class_id
  JOIN teacher t ON t.id = l.teacher_id
  JOIN student s ON s.id = l.student_id
  JOIN (
    SELECT class_id, date, MAX(id) AS id
    FROM lesson GROUP BY class_id, date
  ) latest ON latest.id = l.id
`)
const lessonActual = d1(
  'SELECT COUNT(*) AS n FROM lessons WHERE legacy_id IS NOT NULL',
)
addCheck('lessons migrated', num(lessonExpected[0].n), num(lessonActual[0].n))

const invoiceExpected = await q(`
  SELECT COUNT(*) AS n
  FROM invoice i
  JOIN student s ON s.id = i.student_id
  JOIN (
    SELECT student_id, DATE_FORMAT(month, '%Y-%m') AS month_key, MAX(id) AS id
    FROM invoice GROUP BY student_id, month_key
  ) latest ON latest.id = i.id
`)
const invoiceLegacy = new Set(
  d1('SELECT legacy_id FROM invoices WHERE legacy_id IS NOT NULL').map((r) =>
    Number(r.legacy_id),
  ),
)
const invoiceRows = await q('SELECT id, amount FROM invoice')
const invoiceSourceForMigrated = invoiceRows
  .filter((row) => invoiceLegacy.has(Number(row.id)))
  .reduce((sum, row) => sum + num(row.amount) * 100, 0)
const invoiceActual = d1(
  'SELECT COUNT(*) AS n, COALESCE(SUM(amount_sen), 0) AS s FROM invoices WHERE legacy_id IS NOT NULL',
)
addCheck('invoices migrated', num(invoiceExpected[0].n), num(invoiceActual[0].n))
addCheck(
  'invoice amount migrated (sen)',
  Math.round(invoiceSourceForMigrated),
  num(invoiceActual[0].s),
)

const paymentLegacy = new Set(
  d1('SELECT legacy_id FROM payments WHERE legacy_id IS NOT NULL').map((r) =>
    Number(r.legacy_id),
  ),
)
const receiptRows = await q('SELECT id, amount, amount_paid FROM receipt')
const receiptSourceForMigrated = receiptRows
  .filter((row) => paymentLegacy.has(Number(row.id)))
  .reduce(
    (sum, row) =>
      sum +
      (num(row.amount_paid) > 0 ? num(row.amount_paid) : num(row.amount)) * 100,
    0,
  )
const paymentActual = d1(
  'SELECT COUNT(*) AS n, COALESCE(SUM(amount_sen), 0) AS s FROM payments WHERE legacy_id IS NOT NULL',
)
addCheck(
  'payment amount migrated (sen)',
  Math.round(receiptSourceForMigrated),
  num(paymentActual[0].s),
)

const receiptActual = d1(
  'SELECT COUNT(*) AS n, COALESCE(SUM(amount_sen), 0) AS s FROM receipts',
)
addCheck('receipts migrated', num(paymentActual[0].n), num(receiptActual[0].n))
addCheck(
  'receipt amount migrated (sen)',
  num(paymentActual[0].s),
  num(receiptActual[0].s),
)
const paymentsWithoutReceipts = d1(`
  SELECT COUNT(*) AS n FROM payments p
  WHERE NOT EXISTS (SELECT 1 FROM receipts r WHERE r.payment_id = p.id)
`)
addCheck(
  'payments without receipts',
  0,
  num(paymentsWithoutReceipts[0].n),
)

const payoutLegacy = new Set(
  d1('SELECT legacy_id FROM payouts WHERE legacy_id IS NOT NULL').map((r) =>
    Number(r.legacy_id),
  ),
)
const payoutRows = await q('SELECT id, payment_amount FROM payout')
const payoutSourceForMigrated = payoutRows
  .filter((row) => payoutLegacy.has(Number(row.id)))
  .reduce((sum, row) => sum + num(row.payment_amount) * 100, 0)
const payoutActual = d1(
  'SELECT COUNT(*) AS n, COALESCE(SUM(amount_sen), 0) AS s FROM payouts WHERE legacy_id IS NOT NULL',
)
addCheck(
  'payout amount migrated (sen)',
  Math.round(payoutSourceForMigrated),
  num(payoutActual[0].s),
)

const ticketExpected = await q(`
  SELECT COUNT(*) AS n FROM tickets t
  JOIN user u ON u.id = t.user_id
`)
const ticketActual = d1('SELECT COUNT(*) AS n FROM tickets')
addCheck('tickets migrated', num(ticketExpected[0].n), num(ticketActual[0].n))

const responseExpected = await q(`
  SELECT COUNT(*) AS n FROM ticket_responses r
  JOIN tickets t ON t.id = r.ticket_id
`)
const responseActual = d1('SELECT COUNT(*) AS n FROM ticket_messages')
addCheck('ticket messages migrated', num(responseExpected[0].n), num(responseActual[0].n))
const emptyTicketMessages = d1(
  "SELECT COUNT(*) AS n FROM ticket_messages WHERE TRIM(message) = ''",
)
addCheck('empty ticket messages', 0, num(emptyTicketMessages[0].n))

const cancellationExpected = await q(`
  SELECT COUNT(*) AS n FROM canceled_class c
  JOIN class cl ON cl.id = c.class_id
  JOIN (
    SELECT class_id, canceled_class_date, MAX(id) AS id
    FROM canceled_class GROUP BY class_id, canceled_class_date
  ) latest ON latest.id = c.id
`)
const cancellationActual = d1(
  "SELECT COUNT(*) AS n FROM class_cancellations WHERE uuid LIKE '00000000-0000-4000-9000-%'",
)
addCheck(
  'cancellations migrated',
  num(cancellationExpected[0].n),
  num(cancellationActual[0].n),
)

const creditExpected = await q(`
  SELECT COALESCE(SUM(sc.balance_credit), 0) AS s
  FROM student_credit sc
  JOIN (
    SELECT student_id, MAX(id) AS id
    FROM student_credit GROUP BY student_id
  ) latest ON latest.id = sc.id
`)
const creditActual = d1(
  'SELECT COALESCE(SUM(delta), 0) AS s FROM credit_ledger',
)
addCheck(
  'credit balance',
  num(creditExpected[0].s),
  num(creditActual[0].s),
)

const orphanLessons = d1(`
  SELECT COUNT(*) AS n FROM lessons l
  LEFT JOIN classes c ON c.id = l.class_id
  WHERE c.id IS NULL
`)
addCheck('orphan lessons', 0, num(orphanLessons[0].n))

const duplicateInvoices = d1(`
  SELECT COUNT(*) AS n FROM (
    SELECT student_id, period_month, COUNT(*) c
    FROM invoices GROUP BY student_id, period_month HAVING c > 1
  ) x
`)
addCheck('duplicate invoices', 0, num(duplicateInvoices[0].n))

await connection.end()

const failed = checks.filter((check) => check.hard && !check.pass)
const report = {
  generatedAt: new Date().toISOString(),
  target: databaseName,
  passed: failed.length === 0,
  checks,
  summary: {
    users: { source: num(userExpected[0].n), migrated: num(userActual[0].n) },
    lessons: { source: num(lessonExpected[0].n), migrated: num(lessonActual[0].n) },
    invoices: {
      migrated: num(invoiceActual[0].n),
      amountSen: num(invoiceActual[0].s),
    },
    payments: {
      migrated: num(paymentActual[0].n),
      amountSen: num(paymentActual[0].s),
    },
    receipts: {
      migrated: num(receiptActual[0].n),
      amountSen: num(receiptActual[0].s),
    },
    payouts: {
      migrated: num(payoutActual[0].n),
      amountSen: num(payoutActual[0].s),
    },
    tickets: num(ticketActual[0].n),
    ticketMessages: num(responseActual[0].n),
    cancellations: num(cancellationActual[0].n),
    creditBalance: num(creditActual[0].s),
  },
}

console.log(JSON.stringify(report, null, 2))
if (failed.length > 0) process.exitCode = 1
