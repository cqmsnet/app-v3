#!/usr/bin/env node
/**
 * Reconcile v2 and v3 money totals by month.
 *
 * Usage:
 *   npm run migrate:v2-reconcile
 *   npm run migrate:v2-reconcile -- --remote
 *
 * Two comparisons are reported:
 *
 * 1. raw source vs v3, so every intentional dedupe difference is visible;
 * 2. expected v3 (source after applying the migration rules) vs actual v3,
 *    which must match exactly.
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

const num = (value) => Number(value ?? 0)
const latestInvoiceJoin = `
  JOIN (
    SELECT student_id, DATE_FORMAT(month, '%Y-%m') AS month_key, MAX(id) AS id
    FROM invoice GROUP BY student_id, month_key
  ) latest ON latest.id = i.id
`

const rawInvoices = await q(`
  SELECT DATE_FORMAT(month, '%Y-%m') AS period_month,
         ROUND(SUM(amount) * 100) AS sen
  FROM invoice
  GROUP BY DATE_FORMAT(month, '%Y-%m')
  ORDER BY period_month
`)
const rawPayments = await q(`
  SELECT DATE_FORMAT(i.month, '%Y-%m') AS period_month,
         ROUND(SUM(CASE WHEN r.amount_paid > 0 THEN r.amount_paid ELSE r.amount END) * 100) AS sen
  FROM receipt r
  JOIN invoice i ON i.id = r.invoice_id
  JOIN student s ON s.id = r.student_id
  GROUP BY DATE_FORMAT(i.month, '%Y-%m')
  ORDER BY period_month
`)
const rawPayouts = await q(`
  SELECT DATE_FORMAT(month, '%Y-%m') AS period_month,
         ROUND(SUM(payment_amount) * 100) AS sen
  FROM payout
  GROUP BY DATE_FORMAT(month, '%Y-%m')
  ORDER BY period_month
`)

const expectedInvoices = await q(`
  SELECT DATE_FORMAT(i.month, '%Y-%m') AS period_month,
         ROUND(SUM(i.amount) * 100) AS sen
  FROM invoice i
  JOIN student s ON s.id = i.student_id
  ${latestInvoiceJoin}
  GROUP BY DATE_FORMAT(i.month, '%Y-%m')
  ORDER BY period_month
`)
const expectedPayments = await q(`
  SELECT DATE_FORMAT(i.month, '%Y-%m') AS period_month,
         ROUND(SUM(CASE WHEN r.amount_paid > 0 THEN r.amount_paid ELSE r.amount END) * 100) AS sen
  FROM receipt r
  JOIN invoice i ON i.id = r.invoice_id
  JOIN student s ON s.id = r.student_id
  ${latestInvoiceJoin}
  GROUP BY DATE_FORMAT(i.month, '%Y-%m')
  ORDER BY period_month
`)
const expectedPayouts = await q(`
  SELECT DATE_FORMAT(p.month, '%Y-%m') AS period_month,
         ROUND(SUM(p.payment_amount) * 100) AS sen
  FROM payout p
  JOIN teacher t ON t.id = p.teacher_id
  GROUP BY DATE_FORMAT(p.month, '%Y-%m')
  ORDER BY period_month
`)

await connection.end()

const v3Invoices = d1(
  'SELECT period_month, SUM(amount_sen) AS sen FROM invoices GROUP BY period_month ORDER BY period_month',
)
const v3Payments = d1(
  'SELECT period_month, SUM(amount_sen) AS sen FROM payments GROUP BY period_month ORDER BY period_month',
)
const v3Payouts = d1(
  'SELECT period_month, SUM(amount_sen) AS sen FROM payouts GROUP BY period_month ORDER BY period_month',
)

const toMap = (rows) =>
  new Map(rows.map((row) => [row.period_month, num(row.sen)]))
const sourceInvoiceMap = toMap(rawInvoices)
const sourcePaymentMap = toMap(rawPayments)
const sourcePayoutMap = toMap(rawPayouts)
const expectedInvoiceMap = toMap(expectedInvoices)
const expectedPaymentMap = toMap(expectedPayments)
const expectedPayoutMap = toMap(expectedPayouts)
const v3InvoiceMap = toMap(v3Invoices)
const v3PaymentMap = toMap(v3Payments)
const v3PayoutMap = toMap(v3Payouts)

const months = [
  ...new Set([
    ...sourceInvoiceMap.keys(),
    ...sourcePaymentMap.keys(),
    ...sourcePayoutMap.keys(),
    ...v3InvoiceMap.keys(),
    ...v3PaymentMap.keys(),
    ...v3PayoutMap.keys(),
  ]),
].sort()

const monthly = months.map((month) => {
  const source = {
    invoiceSen: sourceInvoiceMap.get(month) ?? 0,
    paymentSen: sourcePaymentMap.get(month) ?? 0,
    payoutSen: sourcePayoutMap.get(month) ?? 0,
  }
  const expected = {
    invoiceSen: expectedInvoiceMap.get(month) ?? 0,
    paymentSen: expectedPaymentMap.get(month) ?? 0,
    payoutSen: expectedPayoutMap.get(month) ?? 0,
  }
  const v3 = {
    invoiceSen: v3InvoiceMap.get(month) ?? 0,
    paymentSen: v3PaymentMap.get(month) ?? 0,
    payoutSen: v3PayoutMap.get(month) ?? 0,
  }
  return {
    month,
    source,
    expected,
    v3,
    sourceDifference: {
      invoiceSen: source.invoiceSen - v3.invoiceSen,
      paymentSen: source.paymentSen - v3.paymentSen,
      payoutSen: source.payoutSen - v3.payoutSen,
    },
    unexplained: {
      invoiceSen: expected.invoiceSen - v3.invoiceSen,
      paymentSen: expected.paymentSen - v3.paymentSen,
      payoutSen: expected.payoutSen - v3.payoutSen,
    },
  }
})

const sourceDifferences = monthly.filter(
  (row) =>
    row.sourceDifference.invoiceSen !== 0 ||
    row.sourceDifference.paymentSen !== 0 ||
    row.sourceDifference.payoutSen !== 0,
)
const unexplained = monthly.filter(
  (row) =>
    row.unexplained.invoiceSen !== 0 ||
    row.unexplained.paymentSen !== 0 ||
    row.unexplained.payoutSen !== 0,
)

const sum = (rows, key) =>
  rows.reduce((total, row) => total + num(row[key]), 0)

const report = {
  generatedAt: new Date().toISOString(),
  target: databaseName,
  monthsCompared: months.length,
  passed: unexplained.length === 0,
  totals: {
    source: {
      invoiceSen: sum(rawInvoices, 'sen'),
      paymentSen: sum(rawPayments, 'sen'),
      payoutSen: sum(rawPayouts, 'sen'),
    },
    expected: {
      invoiceSen: sum(expectedInvoices, 'sen'),
      paymentSen: sum(expectedPayments, 'sen'),
      payoutSen: sum(expectedPayouts, 'sen'),
    },
    v3: {
      invoiceSen: sum(v3Invoices, 'sen'),
      paymentSen: sum(v3Payments, 'sen'),
      payoutSen: sum(v3Payouts, 'sen'),
    },
  },
  sourceDifferences,
  unexplained,
}

console.log(JSON.stringify(report, null, 2))
if (unexplained.length > 0) process.exitCode = 1
