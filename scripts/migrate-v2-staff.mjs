#!/usr/bin/env node
/**
 * Migrate v2 staff users (admin, root, sales, untyped) into v3 D1.
 *
 * Teacher and student users are handled by migrate-v2-teachers and
 * migrate-v2-students. This script only imports users that have no teacher or
 * student record so every v2 user keeps a traceable v3 identity.
 *
 * Usage:
 *   npm run migrate:v2-staff
 *   npm run migrate:v2-staff -- --remote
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

const [staffRows] = await connection.query(`
  SELECT
    u.id AS user_id,
    u.username,
    u.email,
    u.phone,
    u.group_type,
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
    ui.marital_status
  FROM user u
  LEFT JOIN user_info ui ON ui.user_id = u.id
  WHERE NOT EXISTS (SELECT 1 FROM teacher t WHERE t.user_id = u.id)
    AND NOT EXISTS (SELECT 1 FROM student s WHERE s.user_id = u.id)
  ORDER BY u.id
`)

await connection.end()

const databaseName = remote ? 'cqms-v3-live-db' : 'cqms-dev'
const wranglerConfig = 'apps/api/wrangler.jsonc'

function runD1(query) {
  const args = [
    'wrangler',
    'd1',
    'execute',
    databaseName,
    remote ? '--remote' : '--local',
    '--config',
    wranglerConfig,
    '--command',
    query,
    '--json',
  ]
  if (remote) args.push('--env', 'production')
  const output = execFileSync('npx', args, {
    encoding: 'utf8',
    maxBuffer: 100 * 1024 * 1024,
  })
  return JSON.parse(output)[0]?.results ?? []
}

const existingByEmail = new Map(
  runD1(
    'SELECT id, legacy_id, LOWER(email) AS email, LENGTH(password_hash) AS hash_len FROM users WHERE email IS NOT NULL',
  ).map((row) => [
    String(row.email),
    {
      id: Number(row.id),
      legacyId: row.legacy_id === null ? null : Number(row.legacy_id),
      hashLen: Number(row.hash_len ?? 0),
    },
  ]),
)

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
  return `${String(value).replace(' ', 'T')}Z`
}

const emailValue = (value) => {
  const email = String(value ?? '').trim()
  if (!email || email === '-' || email === '--') return null
  return email.toLowerCase()
}

const seenEmails = new Set()
const seenPhones = new Set()

sql.push(`
INSERT OR IGNORE INTO roles (code, name, description, created_at, updated_at)
VALUES ('super_admin', 'Super Admin', 'Full administrative access', ${quote(now)}, ${quote(now)});
`)

for (const row of staffRows) {
  const userId = Number(row.user_id)
  const email = emailValue(row.email)
  const passwordHash = String(row.password ?? '').startsWith('$2')
    ? row.password
    : null

  let uniqueEmail = null
  if (email && !seenEmails.has(email)) {
    const existing = existingByEmail.get(email)

    if (!existing || existing.legacyId === userId) {
      uniqueEmail = email
    } else if (existing.hashLen === 0 && passwordHash) {
      // Prefer the account that can actually log in when v2 shared an email
      // between staff and a teacher/student without a password.
      sql.push(`
UPDATE users
SET email = NULL,
    data = json_set(
      CASE WHEN json_valid(data) THEN data ELSE '{}' END,
      '$.alternateEmail',
      ${quote(email)}
    )
WHERE id = ${existing.id};
`)
      existingByEmail.delete(email)
      uniqueEmail = email
    }
  }
  if (uniqueEmail) seenEmails.add(uniqueEmail)

  const rawPhone = String(row.phone ?? '').trim()
  let phone = rawPhone
  if (!phone || phone === '60') phone = `legacy-${userId}`
  if (seenPhones.has(phone)) phone = `${phone}-${userId}`
  seenPhones.add(phone)

  const displayName = row.fullname || row.username || `Staff ${userId}`
  const userStatus =
    row.user_status === 'banned' ? 'suspended' : 'active'

  sql.push(`
INSERT INTO users (
  uuid, name, phone, email, password_hash, status, locale, legacy_id, created_at, updated_at
) VALUES (
  ${quote(randomUUID())},
  ${quote(displayName)},
  ${quote(phone)},
  ${quote(uniqueEmail)},
  ${quote(passwordHash)},
  ${quote(userStatus)},
  'ms',
  ${userId},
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
  (SELECT id FROM users WHERE legacy_id = ${userId}),
  ${quote(row.occupation)},
  ${quote(row.address)},
  ${quote(row.state)},
  ${quote(row.country)},
  ${quote(dateOnly(row.dob))},
  ${quote(row.gender ? String(row.gender).toLowerCase() : null)},
  ${quote(row.marital_status ? String(row.marital_status).toLowerCase() : null)},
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
INSERT OR IGNORE INTO user_roles (user_id, role_id, granted_at)
SELECT
  (SELECT id FROM users WHERE legacy_id = ${userId}),
  r.id,
  ${quote(now)}
FROM roles r
WHERE r.code = 'super_admin';
`)
}

const tempDirectory = mkdtempSync(join(tmpdir(), 'cqms-v2-staff-'))
const sqlFile = join(tempDirectory, 'migrate-staff.sql')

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

  console.log(`Migrated ${staffRows.length} staff users.`)
} finally {
  rmSync(tempDirectory, { recursive: true, force: true })
}
