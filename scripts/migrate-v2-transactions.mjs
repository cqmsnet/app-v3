#!/usr/bin/env node
/**
 * Migrate v2 lessons, invoices, receipts/payments, payouts, cancellations,
 * lesson corrections and tickets into v3 D1.
 *
 * Usage:
 *   npm run migrate:v2-transactions
 *   npm run migrate:v2-transactions -- --remote
 */

import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import mysql from 'mysql2/promise'

const remote = process.argv.includes('--remote')
const host = process.env.V2_DB_HOST ?? '127.0.0.1'
const user = process.env.V2_DB_USER ?? 'root'
const password = process.env.V2_DB_PASS ?? 'root'
const database = process.env.V2_DB_NAME ?? 'cqms'
const databaseName = remote ? 'cqms-v3-live-db' : 'cqms-dev'
const wranglerConfig = 'apps/api/wrangler.jsonc'
const batchSize = 3000

const quote = (value) => {
  if (value === null || value === undefined || value === '') return 'NULL'
  return `'${String(value).replaceAll("'", "''")}'`
}
const num = (value, fallback = 0) => {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}
const dateOnly = (value) => (value ? String(value).slice(0, 10) : null)
const timeOnly = (value) => (value ? String(value).slice(0, 5) : null)
const isoDateTime = (value) => {
  if (!value) return null
  return String(value).replace(' ', 'T') + 'Z'
}
const stripHtml = (value) =>
  String(value ?? '')
    .replace(/<img\b[^>]*>/gi, '[imej]')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .trim()

const uuidFor = (prefix, id) =>
  `00000000-0000-4000-${prefix}-${String(id).padStart(12, '0')}`

const userMapFor = (v2Users, v3Users) => {
  const byEmail = new Map()
  const byPhone = new Map()
  for (const row of v3Users) {
    if (row.email) byEmail.set(String(row.email).toLowerCase(), row.id)
    if (row.phone) byPhone.set(String(row.phone), row.id)
  }
  const byV2Id = new Map()
  for (const row of v2Users) {
    const email = String(row.email ?? '').trim().toLowerCase()
    const phone = String(row.phone ?? '').trim()
    const id =
      (email && byEmail.get(email)) ||
      (phone && byPhone.get(phone)) ||
      null
    byV2Id.set(Number(row.id), id)
  }
  return byV2Id
}

function runD1(sql) {
  const args = [
    'wrangler',
    'd1',
    'execute',
    databaseName,
    remote ? '--remote' : '--local',
    '--config',
    wranglerConfig,
    '--command',
    sql,
    '--json',
  ]
  if (remote) args.push('--env', 'production')
  const output = execFileSync('npx', args, {
    encoding: 'utf8',
    maxBuffer: 100 * 1024 * 1024,
  })
  const parsed = JSON.parse(output)
  return parsed[0]?.results ?? []
}

function runStatements(statements, label) {
  if (statements.length === 0) {
    console.log(`${label}: 0 statements`)
    return
  }
  const tempDirectory = mkdtempSync(join(tmpdir(), `cqms-v2-${label}-`))
  try {
    for (let index = 0; index < statements.length; index += batchSize) {
      const chunk = statements.slice(index, index + batchSize)
      const file = join(tempDirectory, `batch-${index}.sql`)
      writeFileSync(file, chunk.join('\n'))
      const args = [
        'wrangler',
        'd1',
        'execute',
        databaseName,
        remote ? '--remote' : '--local',
        '--config',
        wranglerConfig,
        '--file',
        file,
      ]
      if (remote) args.push('--env', 'production')
      execFileSync('npx', args, {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        maxBuffer: 100 * 1024 * 1024,
      })
      console.log(
        `${label}: ${Math.min(index + batchSize, statements.length)}/${statements.length}`,
      )
    }
  } finally {
    rmSync(tempDirectory, { recursive: true, force: true })
  }
}

const connection = await mysql.createConnection({
  host,
  user,
  password,
  database,
  dateStrings: true,
})

const getRows = async (sql) => {
  const [rows] = await connection.query(sql)
  return rows
}

const v2Users = await getRows('SELECT id, email, phone FROM user ORDER BY id')
const v3Users = runD1('SELECT id, email, phone FROM users ORDER BY id')
const userMap = userMapFor(v2Users, v3Users)
const migrationActor =
  runD1("SELECT id FROM users ORDER BY id LIMIT 1")[0]?.id ?? 1

const classLegacy = new Set(
  runD1('SELECT legacy_id FROM classes WHERE legacy_id IS NOT NULL').map(
    (row) => Number(row.legacy_id),
  ),
)
const studentLegacy = new Set(
  runD1('SELECT legacy_id FROM students WHERE legacy_id IS NOT NULL').map(
    (row) => Number(row.legacy_id),
  ),
)
const teacherLegacy = new Set(
  runD1('SELECT legacy_id FROM teachers WHERE legacy_id IS NOT NULL').map(
    (row) => Number(row.legacy_id),
  ),
)
const packageRows = runD1(
  'SELECT id, legacy_id, code FROM packages WHERE legacy_id IS NOT NULL',
)
const packageById = new Map(
  packageRows.map((row) => [
    Number(row.legacy_id),
    { id: row.id, code: row.code },
  ]),
)

const now = new Date().toISOString()

// ── Lessons ────────────────────────────────────────────────────────────────
const lessonRows = await getRows(`
  SELECT l.*
  FROM lesson l
  JOIN class c ON c.id = l.class_id
  JOIN teacher t ON t.id = l.teacher_id
  JOIN student s ON s.id = l.student_id
  JOIN (
    SELECT class_id, date, MAX(id) AS id
    FROM lesson GROUP BY class_id, date
  ) latest ON latest.id = l.id
  ORDER BY l.id
`)

const lessonStatements = []
let skippedLessons = 0
for (const row of lessonRows) {
  const classId = Number(row.class_id)
  const teacherId = Number(row.teacher_id)
  const studentId = Number(row.student_id)
  if (
    !classLegacy.has(classId) ||
    !teacherLegacy.has(teacherId) ||
    !studentLegacy.has(studentId)
  ) {
    skippedLessons += 1
    continue
  }
  const date = dateOnly(row.date)
  if (!date) {
    skippedLessons += 1
    continue
  }
  const grade = ['A', 'B', 'C'].includes(row.grade) ? row.grade : null
  const createdBy = userMap.get(Number(row.create_by)) ?? migrationActor
  lessonStatements.push(`
INSERT OR IGNORE INTO lessons (
  uuid, class_id, teacher_id, student_id, date, period_month,
  time_start, time_end, attended, credit, credit_hour, module_name,
  chapter, page_from, page_to, checklist, grade, remarks, created_by,
  created_at, legacy_id
) VALUES (
  ${quote(randomUUID())},
  (SELECT id FROM classes WHERE legacy_id = ${classId}),
  (SELECT id FROM teachers WHERE legacy_id = ${teacherId}),
  (SELECT id FROM students WHERE legacy_id = ${studentId}),
  ${quote(date)}, ${quote(date.slice(0, 7))},
  ${quote(timeOnly(row.time_start))}, ${quote(timeOnly(row.time_end))},
  1, ${num(row.credit)}, ${num(row.credit_hour)},
  ${quote(row.module_name)}, ${quote(row.module_chapter)},
  ${row.chapter_from === null ? 'NULL' : num(row.chapter_from)},
  ${row.chapter_end === null ? 'NULL' : num(row.chapter_end)},
  ${quote(row.checklist)}, ${quote(grade)}, ${quote(row.remarks)},
  ${createdBy}, ${quote(isoDateTime(row.create_date))}, ${Number(row.id)}
);`)
}
runStatements(lessonStatements, 'lessons')

// ── Invoices ───────────────────────────────────────────────────────────────
const invoiceRows = await getRows(`
  SELECT i.*, s.current_package_id, s.default_package_id
  FROM invoice i
  JOIN student s ON s.id = i.student_id
  JOIN (
    SELECT student_id, DATE_FORMAT(month, '%Y-%m') AS month_key, MAX(id) AS id
    FROM invoice GROUP BY student_id, month_key
  ) latest ON latest.id = i.id
  ORDER BY i.id
`)

const invoiceStatements = []
const invoiceLegacyIds = new Set()
let skippedInvoices = 0
for (const row of invoiceRows) {
  const studentId = Number(row.student_id)
  if (!studentLegacy.has(studentId)) {
    skippedInvoices += 1
    continue
  }
  const packageCandidates = [
    num(row.package, NaN),
    num(row.current_package_id, NaN),
    num(row.default_package_id, NaN),
  ]
  const packageInfo = packageCandidates
    .map((id) => packageById.get(id))
    .find(Boolean)
  if (!packageInfo) {
    skippedInvoices += 1
    continue
  }
  const month = dateOnly(row.month)
  if (!month) {
    skippedInvoices += 1
    continue
  }
  const amountSen = Math.round(num(row.amount) * 100)
  const paidSen = Math.round(num(row.amount_paid) * 100)
  const v2Status = String(row.status ?? '').trim()
  let status = 'unpaid'
  if (v2Status === 'error') status = 'void'
  else if (amountSen <= 0 || paidSen >= amountSen) status = 'paid'
  else if (paidSen > 0) status = 'partial'
  const createdBy = userMap.get(Number(row.create_by)) ?? migrationActor
  invoiceLegacyIds.add(Number(row.id))
  invoiceStatements.push(`
INSERT OR IGNORE INTO invoices (
  uuid, student_id, period_month, package_id, package_code, amount_sen,
  carryforward_credit, status, issued_at, due_date, voided_at, void_reason,
  created_by, created_at, updated_at, legacy_id
) VALUES (
  ${quote(randomUUID())},
  (SELECT id FROM students WHERE legacy_id = ${studentId}),
  ${quote(month.slice(0, 7))}, ${packageInfo.id}, ${quote(packageInfo.code)},
  ${amountSen}, ${num(row.carryforward_credit)},
  ${quote(status)}, ${quote(isoDateTime(row.create_date))}, NULL,
  ${status === 'void' ? quote(isoDateTime(row.create_date)) : 'NULL'},
  ${status === 'void' ? quote('Migrated v2 error status') : 'NULL'},
  ${createdBy}, ${quote(isoDateTime(row.create_date))},
  ${quote(isoDateTime(row.modify_date ?? row.create_date))}, ${Number(row.id)}
);`)
}
runStatements(invoiceStatements, 'invoices')

const invoiceMapRows = runD1(
  'SELECT id, legacy_id, student_id, period_month FROM invoices WHERE legacy_id IS NOT NULL',
)
const invoiceById = new Map(
  invoiceMapRows.map((row) => [
    Number(row.legacy_id),
    {
      id: row.id,
      studentId: row.student_id,
      periodMonth: row.period_month,
    },
  ]),
)

// ── Receipts and payments ──────────────────────────────────────────────────
const receiptRows = await getRows(`
  SELECT r.*
  FROM receipt r
  JOIN invoice i ON i.id = r.invoice_id
  JOIN student s ON s.id = r.student_id
  ORDER BY r.id
`)

const paymentStatements = []
const usedReceiptNumbers = new Set()
let skippedReceipts = 0
for (const row of receiptRows) {
  const invoice = invoiceById.get(Number(row.invoice_id))
  if (!invoice || !studentLegacy.has(Number(row.student_id))) {
    skippedReceipts += 1
    continue
  }
  const amount = num(row.amount_paid) > 0 ? num(row.amount_paid) : num(row.amount)
  const amountSen = Math.round(amount * 100)
  if (amountSen <= 0) {
    skippedReceipts += 1
    continue
  }
  let receiptNumber = String(row.receipt_unique ?? '').trim()
  if (!receiptNumber) receiptNumber = `v2-${row.id}`
  if (usedReceiptNumbers.has(receiptNumber)) {
    receiptNumber = `${receiptNumber}#${row.id}`
  }
  usedReceiptNumbers.add(receiptNumber)
  const v2Status = String(row.status ?? '').toLowerCase()
  const paymentStatus =
    v2Status.includes('pending') ? 'pending' : 'succeeded'
  const methodText = String(row.payment_method ?? '').toLowerCase()
  const method = methodText.includes('bank')
    ? 'bank_transfer'
    : methodText.includes('cash')
      ? 'cash'
      : methodText.includes('billplz')
        ? 'billplz'
        : 'manual'
  const recordedBy = userMap.get(Number(row.create_by)) ?? migrationActor
  const createdAt = isoDateTime(row.create_date)
  paymentStatements.push(`
INSERT INTO payments (
  uuid, invoice_id, student_id, amount_sen, method, vendor,
  vendor_reference, status, period_month, paid_at, recorded_by,
  created_at, updated_at, legacy_id
)
SELECT
  ${quote(randomUUID())}, ${invoice.id}, ${invoice.studentId}, ${amountSen},
  ${quote(method)}, ${quote(row.payment_vendor)},
  ${quote(row.receipt_unique)}, ${quote(paymentStatus)},
  ${quote(invoice.periodMonth)}, ${quote(createdAt)}, ${recordedBy},
  ${quote(createdAt)}, ${quote(isoDateTime(row.modify_date ?? row.create_date))},
  ${Number(row.id)}
WHERE NOT EXISTS (
  SELECT 1 FROM payments WHERE legacy_id = ${Number(row.id)}
);`)
  paymentStatements.push(`
INSERT OR IGNORE INTO receipts (
  uuid, receipt_number, payment_id, invoice_id, amount_sen, period_month,
  issued_at, issued_by, created_at, legacy_id
) VALUES (
  ${quote(randomUUID())}, ${quote(receiptNumber)},
  (SELECT id FROM payments WHERE legacy_id = ${Number(row.id)}),
  ${invoice.id}, ${amountSen}, ${quote(invoice.periodMonth)},
  ${quote(createdAt)}, ${recordedBy}, ${quote(createdAt)}, ${Number(row.id)}
);`)
}
runStatements(paymentStatements, 'payments-receipts')

// ── Payouts ────────────────────────────────────────────────────────────────
const payoutRows = await getRows('SELECT * FROM payout ORDER BY id')
const payoutStatements = []
let skippedPayouts = 0
for (const row of payoutRows) {
  const teacherId = Number(row.teacher_id)
  if (!teacherLegacy.has(teacherId)) {
    skippedPayouts += 1
    continue
  }
  const month = dateOnly(row.month)
  if (!month) {
    skippedPayouts += 1
    continue
  }
  const v2Status = String(row.status ?? '').trim().toLowerCase()
  const status =
    v2Status === 'paid' || v2Status === 'half paid'
      ? 'paid'
      : v2Status === 'unpaid'
        ? 'approved'
        : 'draft'
  const amountSen = Math.round(num(row.payment_amount) * 100)
  const createdBy = userMap.get(Number(row.create_by)) ?? migrationActor
  const createdAt = isoDateTime(row.create_date)
  const remarks = [
    row.remarks ? String(row.remarks).trim() : '',
    v2Status === 'half paid' ? 'Migrated v2 Half Paid status' : '',
    row.payment_proof_one ? `v2 proof: ${row.payment_proof_one}` : '',
    row.payment_proof_two ? `v2 proof: ${row.payment_proof_two}` : '',
  ]
    .filter(Boolean)
    .join(' | ')

  payoutStatements.push(`
INSERT INTO payouts (
  uuid, teacher_id, period_month, amount_sen, status, remarks,
  approved_by, approved_at, paid_at, payment_reference, created_by,
  created_at, updated_at, legacy_id
)
SELECT
  ${quote(randomUUID())},
  (SELECT id FROM teachers WHERE legacy_id = ${teacherId}),
  ${quote(month.slice(0, 7))}, ${amountSen}, ${quote(status)},
  ${quote(remarks)},
  ${status === 'paid' || status === 'approved' ? migrationActor : 'NULL'},
  ${status === 'paid' || status === 'approved' ? quote(createdAt) : 'NULL'},
  ${status === 'paid' ? quote(createdAt) : 'NULL'},
  NULL, ${createdBy}, ${quote(createdAt)},
  ${quote(isoDateTime(row.modify_date ?? row.create_date))}, ${Number(row.id)}
WHERE NOT EXISTS (
  SELECT 1 FROM payouts WHERE legacy_id = ${Number(row.id)}
);`)

  for (const item of [
    ['Internet allowance', num(row.internet_allowance)],
    ['Overtime allowance', num(row.overtime_allowance)],
    ['Bonus', num(row.bonus)],
  ]) {
    const itemAmount = Math.round(Number(item[1]) * 100)
    if (itemAmount <= 0) continue
    payoutStatements.push(`
INSERT INTO payout_items (payout_id, label, amount_sen, note, created_at)
SELECT
  (SELECT id FROM payouts WHERE legacy_id = ${Number(row.id)}),
  ${quote(item[0])}, ${itemAmount}, ${quote('Migrated from v2')},
  ${quote(createdAt)}
WHERE NOT EXISTS (
  SELECT 1 FROM payout_items
  WHERE payout_id = (SELECT id FROM payouts WHERE legacy_id = ${Number(row.id)})
    AND label = ${quote(item[0])}
);`)
  }
}
runStatements(payoutStatements, 'payouts')

// ── Cancellations ──────────────────────────────────────────────────────────
const cancellationRows = await getRows(`
  SELECT c.*
  FROM canceled_class c
  JOIN class cl ON cl.id = c.class_id
  JOIN (
    SELECT class_id, canceled_class_date, MAX(id) AS id
    FROM canceled_class GROUP BY class_id, canceled_class_date
  ) latest ON latest.id = c.id
  ORDER BY c.id
`)
const cancellationStatements = []
let skippedCancellations = 0
for (const row of cancellationRows) {
  const classId = Number(row.class_id)
  if (!classLegacy.has(classId)) {
    skippedCancellations += 1
    continue
  }
  const date = dateOnly(row.canceled_class_date)
  if (!date) {
    skippedCancellations += 1
    continue
  }
  const canceledBy = ['student', 'teacher', 'centre'].includes(
    row.canceled_by,
  )
    ? row.canceled_by
    : 'centre'
  const status = row.new_class_date
    ? 'rescheduled'
    : row.status === 'approved'
      ? 'closed'
      : 'pending'
  const createdBy = userMap.get(Number(row.create_by)) ?? migrationActor
  const followUpBy = userMap.get(Number(row.follow_up_user)) ?? null
  cancellationStatements.push(`
INSERT OR IGNORE INTO class_cancellations (
  uuid, class_id, date, period_month, canceled_by, reason, new_date,
  new_time, status, follow_up_at, follow_up_by, follow_up_remarks,
  created_by, created_at
) VALUES (
  ${quote(uuidFor('9000', row.id))},
  (SELECT id FROM classes WHERE legacy_id = ${classId}),
  ${quote(date)}, ${quote(date.slice(0, 7))}, ${quote(canceledBy)},
  ${quote(row.canceled_reason ?? 'Migrated cancellation')},
  ${quote(dateOnly(row.new_class_date))}, ${quote(timeOnly(row.new_class_time))},
  ${quote(status)}, ${quote(isoDateTime(row.follow_up_date))},
  ${followUpBy ?? 'NULL'}, ${quote(row.follow_up_remarks)},
  ${createdBy}, ${quote(isoDateTime(row.create_date))}
);`)
}
runStatements(cancellationStatements, 'cancellations')

// ── Lesson corrections ─────────────────────────────────────────────────────
const correctionRows = await getRows(`
  SELECT * FROM lesson_update_request WHERE type = 'lesson' ORDER BY id
`)
const migratedLessonLegacy = new Set(
  runD1('SELECT legacy_id FROM lessons WHERE legacy_id IS NOT NULL').map(
    (row) => Number(row.legacy_id),
  ),
)
const correctionStatements = []
let skippedCorrections = 0
for (const row of correctionRows) {
  const lessonId = Number(row.table_id)
  if (!migratedLessonLegacy.has(lessonId)) {
    skippedCorrections += 1
    continue
  }
  let oldData = {}
  let newData = {}
  try {
    oldData = JSON.parse(row.old_data ?? '{}')
    newData = JSON.parse(row.new_data ?? '{}')
  } catch {
    skippedCorrections += 1
    continue
  }
  const proposed = {
    timeStart: timeOnly(newData.time_start),
    timeEnd: timeOnly(newData.time_end),
    attended: true,
    credit: num(newData.credit),
    creditHour: num(newData.credit_hour),
    moduleName: newData.module_name ?? null,
    chapter: newData.module_chapter ?? null,
    pageFrom:
      newData.chapter_from === undefined || newData.chapter_from === ''
        ? null
        : num(newData.chapter_from),
    pageTo:
      newData.chapter_end === undefined || newData.chapter_end === ''
        ? null
        : num(newData.chapter_end),
    checklist: newData.checklist ?? null,
    grade: ['A', 'B', 'C'].includes(newData.grade) ? newData.grade : null,
    remarks: newData.remarks ?? null,
  }
  const status =
    row.status === 'approved'
      ? 'approved'
      : row.status === 'rejected'
        ? 'rejected'
        : 'pending'
  const periodMonth = String(
    newData.date ?? oldData.date ?? isoDateTime(row.create_date) ?? now,
  ).slice(0, 7)
  const requestedBy = userMap.get(Number(row.create_by)) ?? migrationActor
  const decidedBy = userMap.get(Number(row.modify_by)) ?? migrationActor
  correctionStatements.push(`
INSERT OR IGNORE INTO lesson_corrections (
  uuid, lesson_id, requested_by, reason, proposed, status, decided_by,
  decided_at, decision_note, period_month, created_at
) VALUES (
  ${quote(uuidFor('a000', row.id))},
  (SELECT id FROM lessons WHERE legacy_id = ${lessonId}),
  ${requestedBy}, ${quote(row.request_remark ?? 'Migrated v2 correction')},
  ${quote(JSON.stringify(proposed))}, ${quote(status)},
  ${status === 'pending' ? 'NULL' : decidedBy},
  ${status === 'pending' ? 'NULL' : quote(isoDateTime(row.modify_date))},
  ${status === 'pending' ? 'NULL' : quote('Migrated v2 decision')},
  ${quote(periodMonth)}, ${quote(isoDateTime(row.create_date))}
);`)
}
runStatements(correctionStatements, 'lesson-corrections')

// ── Tickets ────────────────────────────────────────────────────────────────
const ticketRows = await getRows(`
  SELECT t.*, u.email AS requester_email, u.phone AS requester_phone
  FROM tickets t
  LEFT JOIN user u ON u.id = t.user_id
  ORDER BY t.id
`)
const ticketStatements = []
let skippedTickets = 0
for (const row of ticketRows) {
  const userId = userMap.get(Number(row.user_id)) ?? migrationActor
  const status = ['open', 'wip', 'donefix', 'nofix', 'expired'].includes(
    row.status,
  )
    ? row.status
    : 'open'
  const department = ['admin', 'sales', 'finance', 'tech'].includes(
    row.department,
  )
    ? row.department
    : null
  const openDate = dateOnly(row.open_date)
  if (!openDate) {
    skippedTickets += 1
    continue
  }
  const closedAt = row.closed_date
    ? isoDateTime(
        `${dateOnly(row.closed_date)} ${String(row.closed_time ?? '00:00:00')}`,
      )
    : null
  const wipBy = userMap.get(Number(row.wip_by)) ?? null
  const closedBy = userMap.get(Number(row.closed_by)) ?? null
  ticketStatements.push(`
INSERT OR IGNORE INTO tickets (
  uuid, user_id, status, department, category, description, metadata,
  open_date, period_month, wip_by, closed_by, closed_at, tag_1, tag_2, tag_3,
  elapsed_days, created_at
) VALUES (
  ${quote(uuidFor('8000', row.id))}, ${userId}, ${quote(status)},
  ${quote(department)}, ${quote(row.category)},
  ${quote(stripHtml(row.description))},
  ${quote(row.metadata ? JSON.stringify(row.metadata) : null)},
  ${quote(openDate)}, ${quote(openDate.slice(0, 7))},
  ${wipBy ?? 'NULL'}, ${closedBy ?? 'NULL'}, ${quote(closedAt)},
  ${quote(row.tag_1)}, ${quote(row.tag_2)}, ${quote(row.tag_3)},
  ${num(row.elapsed_day)}, ${quote(isoDateTime(`${openDate} ${row.open_time ?? '00:00:00'}`))}
);`)
}
runStatements(ticketStatements, 'tickets')

const responseRows = await getRows(
  'SELECT * FROM ticket_responses ORDER BY id',
)
const ticketLegacy = new Set(
  runD1(
    "SELECT uuid FROM tickets WHERE uuid LIKE '00000000-0000-4000-8000-%'",
  ).map((row) => row.uuid),
)
const responseStatements = []
let skippedResponses = 0
for (const row of responseRows) {
  const ticketUuid = uuidFor('8000', row.ticket_id)
  if (!ticketLegacy.has(ticketUuid)) {
    skippedResponses += 1
    continue
  }
  const userId = userMap.get(Number(row.user_id)) ?? migrationActor
  responseStatements.push(`
INSERT OR IGNORE INTO ticket_messages (
  uuid, ticket_id, user_id, message, internal, created_at
) VALUES (
  ${quote(uuidFor('9000', row.id))},
  (SELECT id FROM tickets WHERE uuid = ${quote(ticketUuid)}),
  ${userId}, ${quote(stripHtml(row.message))}, 0,
  ${quote(isoDateTime(row.timestamp))}
);`)
}
runStatements(responseStatements, 'ticket-messages')

await connection.end()

console.log('Migration complete')
console.log(
  JSON.stringify(
    {
      lessons: {
        source: lessonRows.length,
        statements: lessonStatements.length,
        skipped: skippedLessons,
      },
      invoices: {
        source: invoiceRows.length,
        statements: invoiceStatements.length,
        skipped: skippedInvoices,
      },
      receipts: {
        source: receiptRows.length,
        statements: paymentStatements.length,
        skipped: skippedReceipts,
      },
      payouts: {
        source: payoutRows.length,
        statements: payoutStatements.length,
        skipped: skippedPayouts,
      },
      cancellations: {
        source: cancellationRows.length,
        statements: cancellationStatements.length,
        skipped: skippedCancellations,
      },
      corrections: {
        source: correctionRows.length,
        statements: correctionStatements.length,
        skipped: skippedCorrections,
      },
      tickets: {
        source: ticketRows.length,
        statements: ticketStatements.length,
        skipped: skippedTickets,
      },
      ticketMessages: {
        source: responseRows.length,
        statements: responseStatements.length,
        skipped: skippedResponses,
      },
    },
    null,
    2,
  ),
)
