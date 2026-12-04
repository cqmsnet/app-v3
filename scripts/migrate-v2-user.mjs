#!/usr/bin/env node
/**
 * Migrate a single v2 user into the local v3 D1 database.
 *
 * Usage:
 *   npm run migrate:v2-user -- robotys@gmail.com
 *
 * The v2 bcrypt hash is copied as-is. The v3 login flow verifies it once and
 * rehashes the password with PBKDF2 after a successful login.
 */

import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'

const email = process.argv[2] ?? process.env.V2_USER_EMAIL

if (!email) {
  console.error('Usage: npm run migrate:v2-user -- <email>')
  process.exit(1)
}

const host = process.env.V2_DB_HOST ?? '127.0.0.1'
const user = process.env.V2_DB_USER ?? 'root'
const password = process.env.V2_DB_PASS ?? 'root'
const database = process.env.V2_DB_NAME ?? 'cqms'
const escapedEmail = email.replaceAll("'", "''")

const query = `
SELECT
  u.id,
  u.username,
  u.email,
  u.phone,
  u.group_type,
  u.status,
  COALESCE(NULLIF(ui.fullname, ''), u.username) AS fullname,
  u.password,
  DATE_FORMAT(u.create_date, '%Y-%m-%dT%H:%i:%sZ') AS created_at
FROM user u
LEFT JOIN user_info ui ON ui.user_id = u.id
WHERE u.email = '${escapedEmail}'
LIMIT 1
`

let output

try {
  output = execFileSync(
    'mysql',
    [
      '-h',
      host,
      '-u',
      user,
      '-N',
      '-B',
      database,
      '-e',
      query,
    ],
    {
      encoding: 'utf8',
      env: {
        ...process.env,
        MYSQL_PWD: password,
      },
    },
  )
} catch (error) {
  console.error('Could not read the v2 database.')
  console.error(error instanceof Error ? error.message : String(error))
  process.exit(1)
}

const line = output.trim().split('\n').find(Boolean)

if (!line) {
  console.error(`No v2 user found for ${email}.`)
  process.exit(1)
}

const [
  legacyId,
  username,
  emailValue,
  phone,
  groupType,
  status,
  fullname,
  passwordHash,
  createdAt,
] = line.split('\t')

if (!passwordHash?.startsWith('$2')) {
  console.error('The v2 user does not have a bcrypt password hash.')
  process.exit(1)
}

if (!phone) {
  console.error('The v2 user does not have a phone number.')
  process.exit(1)
}

const roleCode =
  groupType === 'root' || groupType === 'admin'
    ? 'super_admin'
    : groupType === 'teacher'
      ? 'teacher'
      : groupType === 'student'
        ? 'student'
        : 'operations_admin'

const roleName =
  roleCode === 'super_admin'
    ? 'Super Admin'
    : roleCode === 'teacher'
      ? 'Teacher'
      : roleCode === 'student'
        ? 'Student'
        : 'Operations Admin'

const now = new Date().toISOString()
const uuid = randomUUID()
const userStatus = status === 'active' ? 'active' : 'suspended'
const displayName = fullname || username || emailValue
const createdAtValue = createdAt || now

const sqlString = (value) =>
  value === null || value === undefined
    ? 'NULL'
    : `'${String(value).replaceAll("'", "''")}'`

const sql = `
INSERT INTO roles (code, name, description, created_at, updated_at)
SELECT ${sqlString(roleCode)}, ${sqlString(roleName)}, 'Migrated from CQMS v2', ${sqlString(now)}, ${sqlString(now)}
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE code = ${sqlString(roleCode)});

INSERT INTO users (
  uuid, name, phone, email, password_hash, status, locale, legacy_id, created_at, updated_at
)
VALUES (
  ${sqlString(uuid)},
  ${sqlString(displayName)},
  ${sqlString(phone)},
  ${sqlString(emailValue)},
  ${sqlString(passwordHash)},
  ${sqlString(userStatus)},
  'ms',
  ${Number(legacyId)},
  ${sqlString(createdAtValue)},
  ${sqlString(now)}
)
ON CONFLICT(email) DO UPDATE SET
  name = excluded.name,
  phone = excluded.phone,
  password_hash = excluded.password_hash,
  status = excluded.status,
  updated_at = excluded.updated_at;

INSERT INTO user_roles (user_id, role_id, granted_at)
SELECT u.id, r.id, ${sqlString(now)}
FROM users u, roles r
WHERE u.email = ${sqlString(emailValue)}
  AND r.code = ${sqlString(roleCode)}
  AND NOT EXISTS (
    SELECT 1 FROM user_roles ur
    WHERE ur.user_id = u.id AND ur.role_id = r.id
  );
`

const tempDirectory = mkdtempSync(join(tmpdir(), 'cqms-v2-user-'))
const sqlFile = join(tempDirectory, 'migrate-user.sql')

try {
  writeFileSync(sqlFile, sql)

  execFileSync(
    'npx',
    [
      'wrangler',
      'd1',
      'execute',
      'cqms-dev',
      '--local',
      '--config',
      'apps/api/wrangler.jsonc',
      '--file',
      sqlFile,
    ],
    {
      cwd: process.cwd(),
      stdio: 'inherit',
    },
  )

  console.log(`Migrated ${emailValue} as ${roleCode}.`)
} finally {
  rmSync(tempDirectory, { recursive: true, force: true })
}
