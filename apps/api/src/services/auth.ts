import { eq } from 'drizzle-orm'
import {
  authSessions,
  createDb,
  roles,
  teachers,
  userInvites,
  users,
  userRoles,
  type User,
} from '@cqms/db'
import { hashPassword } from '../lib/password'
import { randomToken, sha256Hex } from '../lib/crypto'
import type { Env } from '../types'

export const SESSION_COOKIE = 'cqms_session'

const ROLE_LABELS: Record<string, string> = {
  super_admin: 'Super Admin',
  operations_admin: 'Operations Admin',
  supervisor: 'Supervisor',
  finance: 'Finance',
  teacher: 'Teacher',
  student: 'Student',
  support: 'Support',
  auditor: 'Auditor',
}

export interface SessionUser {
  id: string
  name: string
  email: string | null
  phone: string
  locale: string
}

export interface SessionData {
  user: SessionUser
  roles: string[]
  roleLabel: string
  teacherUuid?: string | null
}

export function roleLabelFor(roleCodes: string[]): string {
  if (
    roleCodes.includes('supervisor') &&
    !roleCodes.includes('super_admin') &&
    !roleCodes.includes('operations_admin')
  ) {
    return ROLE_LABELS.supervisor ?? 'Supervisor'
  }
  return ROLE_LABELS[roleCodes[0] ?? ''] ?? 'User'
}

export async function findUserByEmail(env: Env, email: string) {
  const db = createDb(env.DB)
  return db
    .select()
    .from(users)
    .where(eq(users.email, email.trim().toLowerCase()))
    .get()
}

export async function findInternalUserId(env: Env, uuid: string) {
  const db = createDb(env.DB)

  const row = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.uuid, uuid))
    .get()

  return row?.id ?? null
}

export async function updatePasswordHash(
  env: Env,
  userId: number,
  passwordHash: string,
) {
  const db = createDb(env.DB)

  await db
    .update(users)
    .set({
      passwordHash,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(users.id, userId))
}

export async function getRolesForUser(env: Env, userId: number) {
  const db = createDb(env.DB)

  return db
    .select({
      code: roles.code,
      name: roles.name,
    })
    .from(userRoles)
    .innerJoin(roles, eq(userRoles.roleId, roles.id))
    .where(eq(userRoles.userId, userId))
    .all()
}

export async function createWebSession(
  env: Env,
  userId: number,
  roleCodes: string[],
) {
  const db = createDb(env.DB)
  const token = randomToken(32)
  const sessionTokenHash = await sha256Hex(token)
  const now = new Date()
  const lifetimeHours = roleCodes.includes('super_admin') ? 8 : 24 * 7
  const expiresAt = new Date(now.getTime() + lifetimeHours * 60 * 60 * 1000)

  await db.insert(authSessions).values({
    userId,
    clientType: 'web',
    sessionTokenHash,
    accessExpiresAt: expiresAt.toISOString(),
    lastSeenAt: now.toISOString(),
    createdAt: now.toISOString(),
  })

  return {
    token,
    expiresAt,
    maxAgeSeconds: lifetimeHours * 60 * 60,
  }
}

export async function findSession(
  env: Env,
  token: string,
): Promise<SessionData | null> {
  const db = createDb(env.DB)
  const sessionTokenHash = await sha256Hex(token)

  const row = await db
    .select({
      sessionId: authSessions.id,
      userId: authSessions.userId,
      accessExpiresAt: authSessions.accessExpiresAt,
      revokedAt: authSessions.revokedAt,
      userUuid: users.uuid,
      userName: users.name,
      userEmail: users.email,
      userPhone: users.phone,
      userLocale: users.locale,
      userStatus: users.status,
    })
    .from(authSessions)
    .innerJoin(users, eq(authSessions.userId, users.id))
    .where(eq(authSessions.sessionTokenHash, sessionTokenHash))
    .get()

  if (!row) return null
  if (row.revokedAt) return null
  if (row.userStatus !== 'active') return null
  if (new Date(row.accessExpiresAt).getTime() <= Date.now()) return null

  const roleRows = await getRolesForUser(env, row.userId)
  const roleCodes = roleRows.map((role) => role.code)

  const teacherRow = await db
    .select({ type: teachers.type, uuid: teachers.uuid })
    .from(teachers)
    .where(eq(teachers.userId, row.userId))
    .get()

  if (teacherRow?.type === 'supervisor' && !roleCodes.includes('supervisor')) {
    roleCodes.unshift('supervisor')
  }

  await db
    .update(authSessions)
    .set({ lastSeenAt: new Date().toISOString() })
    .where(eq(authSessions.id, row.sessionId))

  return {
    user: {
      id: row.userUuid,
      name: row.userName,
      email: row.userEmail,
      phone: row.userPhone,
      locale: row.userLocale,
    },
    roles: roleCodes,
    roleLabel: roleLabelFor(roleCodes),
    teacherUuid: teacherRow?.uuid ?? null,
  }
}

export async function acceptInvite(
  env: Env,
  token: string,
  password: string,
) {
  const db = createDb(env.DB)
  const tokenHash = await sha256Hex(token)

  const invite = await db
    .select()
    .from(userInvites)
    .where(eq(userInvites.tokenHash, tokenHash))
    .get()

  if (!invite || invite.usedAt) return null
  if (new Date(invite.expiresAt).getTime() <= Date.now()) return null

  const user = await db
    .select()
    .from(users)
    .where(eq(users.id, invite.userId))
    .get()

  if (!user) return null

  const now = new Date().toISOString()
  const passwordHash = await hashPassword(password)

  await db
    .update(users)
    .set({
      passwordHash,
      status: 'active',
      updatedAt: now,
    })
    .where(eq(users.id, user.id))

  await db
    .update(userInvites)
    .set({ usedAt: now })
    .where(eq(userInvites.id, invite.id))

  return {
    email: user.email,
    name: user.name,
  }
}

export async function revokeSession(env: Env, token: string) {
  const db = createDb(env.DB)
  const sessionTokenHash = await sha256Hex(token)

  await db
    .update(authSessions)
    .set({
      revokedAt: new Date().toISOString(),
      revokeReason: 'logout',
    })
    .where(eq(authSessions.sessionTokenHash, sessionTokenHash))
}

export function toSessionUser(user: User): SessionUser {
  return {
    id: user.uuid,
    name: user.name,
    email: user.email,
    phone: user.phone,
    locale: user.locale,
  }
}
