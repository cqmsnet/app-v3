#!/usr/bin/env node
/**
 * Migrate all v2 teacher users and teacher records into v3 D1.
 *
 * Usage:
 *   npm run migrate:v2-teachers
 *   npm run migrate:v2-teachers -- --remote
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

const [teacherRows] = await connection.query(`
  SELECT
    t.id AS teacher_id,
    t.user_id,
    t.code,
    t.type,
    t.status AS teacher_status,
    t.pay_grade,
    t.create_date AS teacher_created,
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
    ti.bank_no,
    ti.bank_name,
    ti.teacher_image_path,
    ti.teacher_grade,
    ti.teacher_education,
    ti.teacher_description
  FROM teacher t
  JOIN user u ON u.id = t.user_id
  LEFT JOIN user_info ui ON ui.user_id = u.id
  LEFT JOIN teacher_info ti ON ti.teacher_id = t.id
  ORDER BY t.id
`)

const [termRows] = await connection.query(`
  SELECT teacher_id, level, start_month, modified_by, modified_at
  FROM payout_level
  ORDER BY teacher_id, start_month
`)

const [scheduleRows] = await connection.query(`
  SELECT id, teacher_id, student_id, day, start_time, is_active, created_at, updated_at
  FROM teacher_schedule
  ORDER BY teacher_id, day, start_time
`)

await connection.end()

const now = new Date().toISOString()
const sql = []

const quote = (value) => {
  if (value === null || value === undefined || value === '') return 'NULL'
  return `'${String(value).replaceAll("'", "''")}'`
}

const dateOnly = (value) => {
  if (!value) return null
  return String(value).slice(0, 10)
}

const isoDateTime = (value) => {
  if (!value) return now
  const text = String(value)
  return `${text.replace(' ', 'T')}Z`
}

const month = (value, fallback) => {
  if (!value) return fallback
  return String(value).slice(0, 7)
}

const emailValue = (value) => {
  const email = String(value ?? '').trim()
  if (!email || email === '-' || email === '--') return null
  return email.toLowerCase()
}

const roleFor = () => 'teacher'

const seenEmails = new Set()
const seenPhones = new Set()

sql.push(`
INSERT OR IGNORE INTO roles (code, name, description, created_at, updated_at)
VALUES ('teacher', 'Teacher', 'Teacher access', ${quote(now)}, ${quote(now)});
`)

for (const row of teacherRows) {
  const teacherId = Number(row.teacher_id)
  const email = emailValue(row.email)
  const uniqueEmail = email && !seenEmails.has(email) ? email : null
  if (uniqueEmail) seenEmails.add(uniqueEmail)

  const rawPhone = String(row.phone ?? '').trim()
  let phone = rawPhone
  if (!phone || phone === '60') phone = `legacy-${teacherId}`
  if (seenPhones.has(phone)) phone = `${phone}-${teacherId}`
  seenPhones.add(phone)

  const displayName = row.fullname || row.username || `Teacher ${teacherId}`
  const userStatus =
    row.user_status === 'banned' ? 'suspended' : 'active'
  const passwordHash = String(row.password ?? '').startsWith('$2')
    ? row.password
    : null
  const userUuid = randomUUID()
  const joinedAt =
    dateOnly(row.teacher_created) ??
    dateOnly(row.user_created) ??
    dateOnly(now)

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
  ${teacherId === null ? 'NULL' : Number(row.user_id)},
  ${quote(isoDateTime(row.user_created))},
  ${quote(now)}
)
ON CONFLICT(legacy_id) DO UPDATE SET
  name = excluded.name,
  phone = excluded.phone,
  email = excluded.email,
  password_hash = COALESCE(users.password_hash, excluded.password_hash),
  status = excluded.status,
  updated_at = excluded.updated_at;
`)

  sql.push(`
INSERT INTO user_profiles (
  user_id, occupation, address, state, country, dob, gender, marital_status, created_at, updated_at
) VALUES (
  (SELECT id FROM users WHERE legacy_id = ${Number(row.user_id)}),
  ${quote(row.occupation)},
  ${quote(row.address)},
  ${quote(row.state)},
  ${quote(row.country)},
  ${quote(dateOnly(row.dob))},
  ${quote(
    row.gender ? String(row.gender).toLowerCase() : null,
  )},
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

  const teacherUuid = randomUUID()
  const teacherStatus =
    row.teacher_status === 'terminated'
      ? 'terminated'
      : row.teacher_status === 'inactive'
        ? 'inactive'
        : 'active'
  const teacherType =
    row.type === 'supervisor' ? 'supervisor' : 'teacher'

  sql.push(`
INSERT INTO teachers (
  uuid, user_id, code, type, status, legacy_pay_grade, joined_at, legacy_id, created_at, updated_at
) VALUES (
  ${quote(teacherUuid)},
  (SELECT id FROM users WHERE legacy_id = ${Number(row.user_id)}),
  ${quote(String(row.code ?? '').trim())},
  ${quote(teacherType)},
  ${quote(teacherStatus)},
  ${quote(row.pay_grade)},
  ${quote(joinedAt)},
  ${teacherId},
  ${quote(now)},
  ${quote(now)}
)
ON CONFLICT(legacy_id) DO UPDATE SET
  user_id = excluded.user_id,
  code = excluded.code,
  type = excluded.type,
  status = excluded.status,
  legacy_pay_grade = excluded.legacy_pay_grade,
  joined_at = excluded.joined_at,
  updated_at = excluded.updated_at;
`)

  sql.push(`
INSERT INTO teacher_profiles (
  teacher_id, bank_no, bank_name, teacher_grade, teacher_education, teacher_description, created_at, updated_at
) VALUES (
  (SELECT id FROM teachers WHERE legacy_id = ${teacherId}),
  ${quote(row.bank_no)},
  ${quote(row.bank_name)},
  ${quote(row.teacher_grade)},
  ${quote(row.teacher_education)},
  ${quote(row.teacher_description)},
  ${quote(now)},
  ${quote(now)}
)
ON CONFLICT(teacher_id) DO UPDATE SET
  bank_no = excluded.bank_no,
  bank_name = excluded.bank_name,
  teacher_grade = excluded.teacher_grade,
  teacher_education = excluded.teacher_education,
  teacher_description = excluded.teacher_description,
  updated_at = excluded.updated_at;
`)

  sql.push(`
INSERT OR IGNORE INTO user_roles (user_id, role_id, granted_at)
SELECT
  (SELECT id FROM users WHERE legacy_id = ${Number(row.user_id)}),
  r.id,
  ${quote(now)}
FROM roles r
WHERE r.code = ${quote(roleFor(row))};
`)
}

const termsByTeacher = new Map()

for (const row of termRows) {
  const teacherId = Number(row.teacher_id)
  if (!termsByTeacher.has(teacherId)) termsByTeacher.set(teacherId, [])
  termsByTeacher.get(teacherId).push(row)
}

for (const row of teacherRows) {
  const teacherId = Number(row.teacher_id)
  const terms = termsByTeacher.get(teacherId) ?? []
  const joinedMonth = month(
    row.teacher_created || row.user_created || now,
    month(now),
  )

  if (terms.length === 0) {
    sql.push(`
INSERT INTO teacher_terms (
  teacher_id, terma, probation_month, start_month, note, created_at
) VALUES (
  (SELECT id FROM teachers WHERE legacy_id = ${teacherId}),
  'parttime',
  NULL,
  ${quote(joinedMonth)},
  'Default term created during v2 migration',
  ${quote(now)}
)
ON CONFLICT(teacher_id, start_month) DO UPDATE SET
  terma = excluded.terma,
  note = excluded.note;
`)
  }

  for (const term of terms) {
    const terma =
      term.level === 'coordinator'
        ? 'supervisor'
        : term.level === 'fulltime'
          ? 'fulltime'
          : term.level === 'probation'
            ? 'probation'
            : 'parttime'

    sql.push(`
INSERT INTO teacher_terms (
  teacher_id, terma, probation_month, start_month, note, created_at
) VALUES (
  (SELECT id FROM teachers WHERE legacy_id = ${teacherId}),
  ${quote(terma)},
  NULL,
  ${quote(month(term.start_month, joinedMonth))},
  'Migrated from v2 payout_level',
  ${quote(now)}
)
ON CONFLICT(teacher_id, start_month) DO UPDATE SET
  terma = excluded.terma,
  note = excluded.note;
`)
  }
}

for (const row of scheduleRows) {
  const teacherId = Number(row.teacher_id)
  const rawStudentId = String(row.student_id ?? '').trim()
  const isBlocked =
    !rawStudentId || rawStudentId === 'block' || rawStudentId === '0'
  const startTime = String(row.start_time).slice(0, 5)

  sql.push(`
INSERT INTO teacher_slots (
  teacher_id, day, start_time, status, active, created_at
) VALUES (
  (SELECT id FROM teachers WHERE legacy_id = ${teacherId}),
  ${quote(String(row.day).toLowerCase())},
  ${quote(startTime)},
  ${quote(isBlocked ? 'blocked' : 'available')},
  ${isBlocked ? 0 : 1},
  ${quote(now)}
)
ON CONFLICT(teacher_id, day, start_time) DO UPDATE SET
  status = excluded.status,
  active = excluded.active;
`)
}

const tempDirectory = mkdtempSync(join(tmpdir(), 'cqms-v2-teachers-'))
const sqlFile = join(tempDirectory, 'migrate-teachers.sql')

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
    `Migrated ${teacherRows.length} teachers, ${termRows.length} payout terms, ${scheduleRows.length} schedule rows.`,
  )
} finally {
  rmSync(tempDirectory, { recursive: true, force: true })
}
