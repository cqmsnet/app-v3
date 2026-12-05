#!/usr/bin/env node
/**
 * Migrate v2 packages, modules, students, classes, opening credit and booked
 * teacher schedule rows into v3 D1.
 *
 * Usage:
 *   npm run migrate:v2-students
 *   npm run migrate:v2-students -- --remote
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

const connection = await mysql.createConnection({
  host,
  user,
  password,
  database,
  dateStrings: true,
})

const [packageRows] = await connection.query(`
  SELECT id, package_code, package_name, package_mode, package_price,
         package_credit, package_credit_hour, first_month_availability,
         is_default, status, sort
  FROM packages
  ORDER BY id
`)

const [moduleRows] = await connection.query(`
  SELECT id, module_name, module_chapter, chapter_label, chapter_from, chapter_to
  FROM modules
  ORDER BY id
`)

const [studentRows] = await connection.query(`
  SELECT
    s.id AS student_id,
    s.user_id,
    s.current_teacher_id,
    s.current_package_id,
    s.default_package_id,
    s.mode,
    s.current_class,
    s.intake,
    s.status AS student_status,
    s.create_date AS student_created,
    u.username,
    u.email,
    u.phone,
    u.status AS user_status,
    u.password,
    u.create_date AS user_created,
    ui.fullname,
    ui.occupation,
    ui.address,
    ui.state,
    ui.country,
    ui.dob,
    ui.gender,
    ui.marital_status,
    si.join_reason,
    si.goal,
    si.prev_experience,
    si.tag
  FROM student s
  JOIN user u ON u.id = s.user_id
  LEFT JOIN user_info ui ON ui.user_id = u.id
  LEFT JOIN student_info si ON si.student_id = s.id
  ORDER BY s.id
`)

const [classRows] = await connection.query(`
  SELECT id, teacher_id, student_id, module_id, status, create_date
  FROM class
  ORDER BY id
`)

const [teacherIdRows] = await connection.query(`SELECT id FROM teacher`)

const [inactiveRows] = await connection.query(`
  SELECT id, student_id, inactive_date, inactive_reason
  FROM inactive_student
  ORDER BY id
`)

const [removedRows] = await connection.query(`
  SELECT id, student_id, removed_date, removed_reason
  FROM removed_student
  ORDER BY id
`)

const [creditRows] = await connection.query(`
  SELECT sc.student_id, sc.balance_credit, sc.date
  FROM student_credit sc
  JOIN (
    SELECT student_id, MAX(id) AS id
    FROM student_credit
    GROUP BY student_id
  ) latest ON latest.id = sc.id
`)

const [bookedScheduleRows] = await connection.query(`
  SELECT teacher_id, student_id, day, start_time
  FROM teacher_schedule
  WHERE student_id IS NOT NULL
    AND student_id <> 'block'
    AND student_id <> '0'
    AND student_id <> ''
  ORDER BY teacher_id, day, start_time
`)

const [existingEmails] = await connection.query(`
  SELECT email FROM user
  WHERE email IS NOT NULL
    AND email <> ''
    AND email <> '-'
    AND email <> '--'
    AND group_type IN ('root', 'admin', 'sales', 'teacher')
`)

await connection.end()

const now = new Date().toISOString()
const sql = []
const seenEmails = new Set(
  existingEmails.map((row) => String(row.email).toLowerCase()),
)
const seenPackageCodes = new Set()

const quote = (value) => {
  if (value === null || value === undefined || value === '') return 'NULL'
  return `'${String(value).replaceAll("'", "''")}'`
}

const dateOnly = (value) => {
  if (!value) return null
  return String(value).slice(0, 10)
}

const month = (value, fallback) => {
  if (!value) return fallback
  return String(value).slice(0, 7)
}

const addThirtyMinutes = (time) => {
  const [hours, minutes] = String(time).split(':').map(Number)
  const total = hours * 60 + minutes + 30
  return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(
    total % 60,
  ).padStart(2, '0')}`
}

const emailValue = (value) => {
  const email = String(value ?? '').trim().toLowerCase()
  if (!email || email === '-' || email === '--') return null
  return email
}

const packageModeById = new Map(
  packageRows.map((row) => [Number(row.id), row.package_mode || 'kbo']),
)

const studentIds = new Set(studentRows.map((row) => Number(row.student_id)))
const teacherIds = new Set(teacherIdRows.map((row) => Number(row.id)))
const moduleIds = new Set(moduleRows.map((row) => Number(row.id)))

const validClassRows = classRows.filter(
  (row) =>
    studentIds.has(Number(row.student_id)) &&
    teacherIds.has(Number(row.teacher_id)) &&
    moduleIds.has(Number(row.module_id)),
)

const classByTeacherStudent = new Map()
for (const row of validClassRows) {
  if (row.status !== 'active') continue
  const key = `${Number(row.teacher_id)}:${Number(row.student_id)}`
  if (!classByTeacherStudent.has(key)) classByTeacherStudent.set(key, row)
}

sql.push(`
INSERT OR IGNORE INTO roles (code, name, description, created_at, updated_at)
VALUES ('student', 'Student', 'Student access', ${quote(now)}, ${quote(now)});
`)

for (const row of packageRows) {
  const id = Number(row.id)
  let code = String(row.package_code ?? `package-${id}`).trim()
  if (seenPackageCodes.has(code)) code = `${code}-${id}`
  seenPackageCodes.add(code)

  const status = row.status === 'available' ? 'active' : 'inactive'
  const firstMonthOnly =
    String(row.first_month_availability).toUpperCase() === 'TRUE' ? 1 : 0
  const isDefault = row.is_default === 'yes' ? 1 : 0
  const priceSen = Math.round(Number(row.package_price) * 100)

  sql.push(`
INSERT INTO packages (
  code, name, mode, price_sen, credit, credit_hour, first_month_only,
  is_default, status, sort, legacy_id, created_at, updated_at
) VALUES (
  ${quote(code)},
  ${quote(row.package_name)},
  ${quote(row.package_mode || 'kbo')},
  ${priceSen},
  ${Number(row.package_credit)},
  ${Number(row.package_credit_hour)},
  ${firstMonthOnly},
  ${isDefault},
  ${quote(status)},
  ${Number(row.sort ?? 0)},
  ${id},
  ${quote(now)},
  ${quote(now)}
)
ON CONFLICT(legacy_id) DO UPDATE SET
  code = excluded.code,
  name = excluded.name,
  mode = excluded.mode,
  price_sen = excluded.price_sen,
  credit = excluded.credit,
  credit_hour = excluded.credit_hour,
  first_month_only = excluded.first_month_only,
  is_default = excluded.is_default,
  status = excluded.status,
  sort = excluded.sort,
  updated_at = excluded.updated_at;
`)
}

for (const row of moduleRows) {
  sql.push(`
INSERT INTO modules (
  name, chapter, chapter_label, chapter_from, chapter_to, legacy_id, created_at, updated_at
) VALUES (
  ${quote(row.module_name)},
  ${quote(row.module_chapter)},
  ${quote(row.chapter_label)},
  ${Number(row.chapter_from)},
  ${Number(row.chapter_to)},
  ${Number(row.id)},
  ${quote(now)},
  ${quote(now)}
)
ON CONFLICT(legacy_id) DO UPDATE SET
  name = excluded.name,
  chapter = excluded.chapter,
  chapter_label = excluded.chapter_label,
  chapter_from = excluded.chapter_from,
  chapter_to = excluded.chapter_to,
  updated_at = excluded.updated_at;
`)
}

for (const row of studentRows) {
  const studentId = Number(row.student_id)
  const userId = Number(row.user_id)
  const email = emailValue(row.email)
  const uniqueEmail = email && !seenEmails.has(email) ? email : null
  if (uniqueEmail) seenEmails.add(uniqueEmail)

  const rawPhone = String(row.phone ?? '').trim()
  const phone = rawPhone || `legacy-s-${studentId}`
  const displayName = row.fullname || row.username || `Student ${studentId}`
  const userStatus = row.user_status === 'banned' ? 'suspended' : 'active'
  const passwordHash = String(row.password ?? '').startsWith('$2')
    ? row.password
    : null
  const userUuid = randomUUID()
  const studentUuid = randomUUID()
  const status =
    row.student_status === 'inactive'
      ? 'inactive'
      : row.student_status === 'removed'
        ? 'removed'
        : 'active'
  const mode =
    row.mode || packageModeById.get(Number(row.current_package_id)) || 'kbo'
  const intake = dateOnly(row.intake) ?? dateOnly(row.student_created) ?? dateOnly(now)

  sql.push(`
INSERT INTO users (
  uuid, name, phone, email, password_hash, status, locale, legacy_id, created_at, updated_at
) VALUES (
  ${quote(userUuid)},
  ${quote(displayName)},
  ${quote(phone)},
  ${quote(uniqueEmail)},
  ${quote(passwordHash)},
  ${quote(userStatus)},
  'ms',
  ${userId},
  ${quote(now)},
  ${quote(now)}
)
ON CONFLICT(legacy_id) DO UPDATE SET
  name = excluded.name,
  phone = excluded.phone,
  email = COALESCE(users.email, excluded.email),
  password_hash = COALESCE(users.password_hash, excluded.password_hash),
  status = excluded.status,
  updated_at = excluded.updated_at;
`)

  sql.push(`
INSERT INTO user_profiles (
  user_id, occupation, address, state, country, dob, gender, marital_status, created_at, updated_at
) VALUES (
  (SELECT id FROM users WHERE legacy_id = ${userId}),
  ${quote(row.occupation)},
  ${quote(row.address)},
  ${quote(row.state)},
  ${quote(row.country)},
  ${quote(dateOnly(row.dob))},
  ${quote(row.gender ? String(row.gender).toLowerCase() : null)},
  ${quote(
    row.marital_status ? String(row.marital_status).toLowerCase() : null,
  )},
  ${quote(now)},
  ${quote(now)}
)
ON CONFLICT(user_id) DO UPDATE SET
  occupation = excluded.occupation,
  address = excluded.address,
  state = excluded.state,
  country = excluded.country,
  dob = excluded.dob,
  gender = excluded.gender,
  marital_status = excluded.marital_status,
  updated_at = excluded.updated_at;
`)

  sql.push(`
INSERT INTO students (
  uuid, user_id, status, mode, intake, current_teacher_id, current_package_id,
  default_package_id, legacy_id, created_at, updated_at
) VALUES (
  ${quote(studentUuid)},
  (SELECT id FROM users WHERE legacy_id = ${userId}),
  ${quote(status)},
  ${quote(mode)},
  ${quote(intake)},
  (SELECT id FROM teachers WHERE legacy_id = ${Number(row.current_teacher_id)}),
  (SELECT id FROM packages WHERE legacy_id = ${Number(row.current_package_id)}),
  (SELECT id FROM packages WHERE legacy_id = ${Number(row.default_package_id)}),
  ${studentId},
  ${quote(now)},
  ${quote(now)}
)
ON CONFLICT(legacy_id) DO UPDATE SET
  user_id = excluded.user_id,
  status = excluded.status,
  mode = excluded.mode,
  intake = excluded.intake,
  current_teacher_id = excluded.current_teacher_id,
  current_package_id = excluded.current_package_id,
  default_package_id = excluded.default_package_id,
  updated_at = excluded.updated_at;
`)

  sql.push(`
INSERT INTO student_profiles (
  student_id, join_reason, goal, prev_experience, tag, legacy_id, created_at, updated_at
) VALUES (
  (SELECT id FROM students WHERE legacy_id = ${studentId}),
  ${quote(row.join_reason)},
  ${quote(row.goal)},
  ${quote(row.prev_experience)},
  ${quote(row.tag)},
  ${studentId},
  ${quote(now)},
  ${quote(now)}
)
ON CONFLICT(student_id) DO UPDATE SET
  join_reason = excluded.join_reason,
  goal = excluded.goal,
  prev_experience = excluded.prev_experience,
  tag = excluded.tag,
  updated_at = excluded.updated_at;
`)

  const startMonth = month(intake, month(now))
  sql.push(`
INSERT INTO student_packages (
  student_id, package_id, start_month, end_month, is_default, created_at
) VALUES (
  (SELECT id FROM students WHERE legacy_id = ${studentId}),
  (SELECT id FROM packages WHERE legacy_id = ${Number(row.current_package_id)}),
  ${quote(startMonth)},
  NULL,
  1,
  ${quote(now)}
)
ON CONFLICT(student_id, package_id, start_month) DO UPDATE SET
  is_default = excluded.is_default;
`)

  sql.push(`
INSERT OR IGNORE INTO user_roles (user_id, role_id, granted_at)
SELECT
  (SELECT id FROM users WHERE legacy_id = ${userId}),
  r.id,
  ${quote(now)}
FROM roles r
WHERE r.code = 'student';
`)
}

for (const row of validClassRows) {
  const status =
    row.status === 'removed'
      ? 'removed'
      : row.status === 'inactive'
        ? 'inactive'
        : row.status === 'reschedule'
          ? 'rescheduled'
          : 'active'

  sql.push(`
INSERT INTO classes (
  uuid, student_id, teacher_id, module_id, status, started_at, legacy_id, created_at, updated_at
) VALUES (
  ${quote(randomUUID())},
  (SELECT id FROM students WHERE legacy_id = ${Number(row.student_id)}),
  (SELECT id FROM teachers WHERE legacy_id = ${Number(row.teacher_id)}),
  (SELECT id FROM modules WHERE legacy_id = ${Number(row.module_id)}),
  ${quote(status)},
  ${quote(dateOnly(row.create_date) ?? dateOnly(now))},
  ${Number(row.id)},
  ${quote(now)},
  ${quote(now)}
)
ON CONFLICT(legacy_id) DO UPDATE SET
  student_id = excluded.student_id,
  teacher_id = excluded.teacher_id,
  module_id = excluded.module_id,
  status = excluded.status,
  started_at = excluded.started_at,
  updated_at = excluded.updated_at;
`)
}

for (const row of inactiveRows) {
  if (!studentIds.has(Number(row.student_id))) continue

  sql.push(`
INSERT INTO student_status_events (
  student_id, status, effective_date, reason, created_at, legacy_id
)
SELECT
  (SELECT id FROM students WHERE legacy_id = ${Number(row.student_id)}),
  'inactive',
  ${quote(dateOnly(row.inactive_date) ?? dateOnly(now))},
  ${quote(row.inactive_reason)},
  ${quote(now)},
  ${Number(row.id)}
WHERE NOT EXISTS (
  SELECT 1 FROM student_status_events
  WHERE legacy_id = ${Number(row.id)} AND status = 'inactive'
);
`)
}

for (const row of removedRows) {
  if (!studentIds.has(Number(row.student_id))) continue

  sql.push(`
INSERT INTO student_status_events (
  student_id, status, effective_date, reason, created_at, legacy_id
)
SELECT
  (SELECT id FROM students WHERE legacy_id = ${Number(row.student_id)}),
  'removed',
  ${quote(dateOnly(row.removed_date) ?? dateOnly(now))},
  ${quote(row.removed_reason)},
  ${quote(now)},
  ${Number(row.id)}
WHERE NOT EXISTS (
  SELECT 1 FROM student_status_events
  WHERE legacy_id = ${Number(row.id)} AND status = 'removed'
);
`)
}

for (const row of creditRows) {
  const studentId = Number(row.student_id)
  const delta = Number(row.balance_credit ?? 0)
  const periodMonth = month(row.date, month(now))

  sql.push(`
INSERT INTO credit_ledger (
  student_id, delta, reason, period_month, note, idempotency_key, created_at
) VALUES (
  (SELECT id FROM students WHERE legacy_id = ${studentId}),
  ${delta},
  'migration_opening',
  ${quote(periodMonth)},
  'Opening credit imported from v2 student_credit',
  ${quote(`v2-opening-${studentId}`)},
  ${quote(now)}
)
ON CONFLICT(idempotency_key) DO UPDATE SET
  delta = excluded.delta,
  period_month = excluded.period_month,
  note = excluded.note;
`)
}

for (const row of bookedScheduleRows) {
  const classRow = classByTeacherStudent.get(
    `${Number(row.teacher_id)}:${Number(row.student_id)}`,
  )
  if (!classRow) continue

  const startTime = String(row.start_time).slice(0, 5)
  sql.push(`
INSERT OR IGNORE INTO class_schedules (
  uuid, class_id, teacher_id, student_id, day, start_time, end_time,
  status, created_at, updated_at
) VALUES (
  ${quote(randomUUID())},
  (SELECT id FROM classes WHERE legacy_id = ${Number(classRow.id)}),
  (SELECT id FROM teachers WHERE legacy_id = ${Number(row.teacher_id)}),
  (SELECT id FROM students WHERE legacy_id = ${Number(row.student_id)}),
  ${quote(String(row.day).toLowerCase())},
  ${quote(startTime)},
  ${quote(addThirtyMinutes(startTime))},
  'active',
  ${quote(now)},
  ${quote(now)}
);
`)
}

const tempDirectory = mkdtempSync(join(tmpdir(), 'cqms-v2-students-'))
const sqlFile = join(tempDirectory, 'migrate-students.sql')

try {
  writeFileSync(sqlFile, sql.join('\n'))

  const args = [
    'wrangler',
    'd1',
    'execute',
    remote ? 'cqms-v3-live-db' : 'cqms-dev',
    remote ? '--remote' : '--local',
    '--config',
    'apps/api/wrangler.jsonc',
    '--file',
    sqlFile,
  ]

  if (remote) args.push('--env', 'production')

  execFileSync('npx', args, {
    cwd: process.cwd(),
    stdio: 'inherit',
  })

  console.log(
    `Migrated ${packageRows.length} packages, ${moduleRows.length} modules, ${studentRows.length} students, ${validClassRows.length} classes (${classRows.length - validClassRows.length} skipped), ${creditRows.length} opening credit rows.`,
  )
} finally {
  rmSync(tempDirectory, { recursive: true, force: true })
}
