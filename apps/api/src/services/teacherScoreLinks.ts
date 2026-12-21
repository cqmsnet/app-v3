import { and, desc, eq, gt, isNull, lt } from 'drizzle-orm'
import {
  classes,
  createDb,
  lessons,
  teacherScoreLinks,
  teachers,
  users,
} from '@cqms/db'
import { randomToken, sha256Hex } from '../lib/crypto'
import type { Env } from '../types'
import { getLessonClassOptions } from './lessons'

export const TEACHER_SCORE_LINK_TTL_DAYS = 90

function todayInMalaysia() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kuala_Lumpur',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

async function findTeacher(env: Env, uuid: string) {
  const db = createDb(env.DB)
  return db
    .select({
      teacherId: teachers.id,
      uuid: teachers.uuid,
      userId: users.id,
      code: teachers.code,
      status: teachers.status,
      name: users.name,
    })
    .from(teachers)
    .innerJoin(users, eq(teachers.userId, users.id))
    .where(eq(teachers.uuid, uuid))
    .get()
}

export async function getTeacherScoreLinkStatus(env: Env, uuid: string) {
  const db = createDb(env.DB)
  const teacher = await findTeacher(env, uuid)
  if (!teacher) return null

  const now = new Date().toISOString()
  const active = await db
    .select({
      createdAt: teacherScoreLinks.createdAt,
      expiresAt: teacherScoreLinks.expiresAt,
      lastUsedAt: teacherScoreLinks.lastUsedAt,
    })
    .from(teacherScoreLinks)
    .where(
      and(
        eq(teacherScoreLinks.teacherId, teacher.teacherId),
        isNull(teacherScoreLinks.revokedAt),
        isNull(teacherScoreLinks.deletedAt),
        gt(teacherScoreLinks.expiresAt, now),
      ),
    )
    .orderBy(desc(teacherScoreLinks.id))
    .get()

  return {
    teacher: {
      uuid: teacher.uuid,
      name: teacher.name,
      code: teacher.code,
      status: teacher.status,
    },
    active: active ?? null,
  }
}

export async function createTeacherScoreLink(
  env: Env,
  uuid: string,
  actorId: number,
) {
  const db = createDb(env.DB)
  const teacher = await findTeacher(env, uuid)
  if (!teacher) return { error: 'NOT_FOUND' as const }
  if (teacher.status !== 'active') {
    return { error: 'TEACHER_INACTIVE' as const }
  }

  const token = randomToken(32)
  const tokenHash = await sha256Hex(token)
  const now = new Date()
  const nowIso = now.toISOString()
  const expiresAt = new Date(
    now.getTime() + TEACHER_SCORE_LINK_TTL_DAYS * 24 * 60 * 60 * 1000,
  ).toISOString()

  await db
    .update(teacherScoreLinks)
    .set({ revokedAt: nowIso })
    .where(
      and(
        eq(teacherScoreLinks.teacherId, teacher.teacherId),
        isNull(teacherScoreLinks.revokedAt),
      ),
    )

  await db.insert(teacherScoreLinks).values({
    teacherId: teacher.teacherId,
    tokenHash,
    expiresAt,
    createdBy: actorId,
    createdAt: nowIso,
  })

  return {
    expiresAt,
    url: `/teacher-score/${token}`,
  }
}

export async function revokeTeacherScoreLink(env: Env, uuid: string) {
  const db = createDb(env.DB)
  const teacher = await findTeacher(env, uuid)
  if (!teacher) return { error: 'NOT_FOUND' as const }

  const nowIso = new Date().toISOString()
  await db
    .update(teacherScoreLinks)
    .set({ revokedAt: nowIso })
    .where(
      and(
        eq(teacherScoreLinks.teacherId, teacher.teacherId),
        isNull(teacherScoreLinks.revokedAt),
      ),
    )

  return { ok: true as const }
}

export interface ResolvedScoreLink {
  linkId: number
  teacherId: number
  teacherUuid: string
  teacherUserId: number
  teacherCode: string
  teacherName: string
}

export async function resolveScoreLink(
  env: Env,
  token: string,
): Promise<ResolvedScoreLink | null> {
  if (!/^[A-Za-z0-9_-]{32,128}$/.test(token)) return null

  const db = createDb(env.DB)
  const tokenHash = await sha256Hex(token)
  const now = new Date().toISOString()

  const row = await db
    .select({
      linkId: teacherScoreLinks.id,
      teacherId: teachers.id,
      teacherUuid: teachers.uuid,
      teacherUserId: users.id,
      teacherCode: teachers.code,
      teacherName: users.name,
      teacherStatus: teachers.status,
    })
    .from(teacherScoreLinks)
    .innerJoin(teachers, eq(teacherScoreLinks.teacherId, teachers.id))
    .innerJoin(users, eq(teachers.userId, users.id))
    .where(
      and(
        eq(teacherScoreLinks.tokenHash, tokenHash),
        isNull(teacherScoreLinks.revokedAt),
        isNull(teacherScoreLinks.deletedAt),
        gt(teacherScoreLinks.expiresAt, now),
      ),
    )
    .get()

  if (!row || row.teacherStatus !== 'active') return null

  return {
    linkId: row.linkId,
    teacherId: row.teacherId,
    teacherUuid: row.teacherUuid,
    teacherUserId: row.teacherUserId,
    teacherCode: row.teacherCode,
    teacherName: row.teacherName,
  }
}

export async function getScoreLinkContext(env: Env, link: ResolvedScoreLink) {
  const classes = await getLessonClassOptions(env, link.teacherUuid)
  return {
    teacher: {
      uuid: link.teacherUuid,
      name: link.teacherName,
      code: link.teacherCode,
    },
    classes,
    today: todayInMalaysia(),
  }
}

export async function listScoreLinkPreviousLessons(
  env: Env,
  link: ResolvedScoreLink,
  classUuid: string,
  beforeDate: string,
) {
  const db = createDb(env.DB)
  const classRow = await db
    .select({
      id: classes.id,
      teacherId: classes.teacherId,
    })
    .from(classes)
    .where(eq(classes.uuid, classUuid))
    .get()

  if (!classRow) return { error: 'CLASS_NOT_FOUND' as const }
  if (classRow.teacherId !== link.teacherId) {
    return { error: 'FORBIDDEN' as const }
  }

  const rows = await db
    .select({
      uuid: lessons.uuid,
      date: lessons.date,
      periodMonth: lessons.periodMonth,
      timeStart: lessons.timeStart,
      timeEnd: lessons.timeEnd,
      attended: lessons.attended,
      absentReason: lessons.absentReason,
      credit: lessons.credit,
      moduleName: lessons.moduleName,
      chapter: lessons.chapter,
      pageFrom: lessons.pageFrom,
      pageTo: lessons.pageTo,
      grade: lessons.grade,
      remarks: lessons.remarks,
      correctedAt: lessons.correctedAt,
    })
    .from(lessons)
    .where(and(eq(lessons.classId, classRow.id), lt(lessons.date, beforeDate)))
    .orderBy(desc(lessons.date), desc(lessons.id))
    .limit(20)
    .all()

  return { items: rows }
}

export async function touchScoreLink(env: Env, linkId: number) {
  const db = createDb(env.DB)
  await db
    .update(teacherScoreLinks)
    .set({ lastUsedAt: new Date().toISOString() })
    .where(eq(teacherScoreLinks.id, linkId))
}
