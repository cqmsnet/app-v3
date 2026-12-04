import { auditLog, createDb } from '@cqms/db'
import type { Env } from '../types'

export interface AuditEvent {
  actorUserId?: number
  onBehalfOfUserId?: number
  action: string
  entityType: string
  entityId?: string
  before?: unknown
  after?: unknown
  requestId?: string
  periodMonth?: string
}

export async function recordAudit(env: Env, event: AuditEvent) {
  const db = createDb(env.DB)

  await db.insert(auditLog).values({
    actorUserId: event.actorUserId ?? null,
    onBehalfOfUserId: event.onBehalfOfUserId ?? null,
    action: event.action,
    entityType: event.entityType,
    entityId: event.entityId ?? null,
    before: event.before === undefined ? null : JSON.stringify(event.before),
    after: event.after === undefined ? null : JSON.stringify(event.after),
    requestId: event.requestId ?? null,
    periodMonth: event.periodMonth ?? null,
    at: new Date().toISOString(),
  })
}
