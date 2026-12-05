import { and, desc, eq, like, or, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/sqlite-core'
import {
  createDb,
  ticketMessages,
  tickets,
  users,
} from '@cqms/db'
import type { Env } from '../types'
import { modelUuid } from '@cqms/shared'

export const TICKET_STATUSES = [
  'open',
  'wip',
  'donefix',
  'nofix',
  'expired',
] as const
export const TICKET_DEPARTMENTS = [
  'admin',
  'sales',
  'finance',
  'tech',
] as const

export type TicketStatus = (typeof TICKET_STATUSES)[number]
export type TicketDepartment = (typeof TICKET_DEPARTMENTS)[number]

const creator = alias(users, 'ticket_creator')
const assignee = alias(users, 'ticket_assignee')
const closer = alias(users, 'ticket_closer')

export async function listTickets(
  env: Env,
  filters: {
    q?: string
    status?: string
    department?: string
    page: number
    perPage: number
  },
) {
  const db = createDb(env.DB)
  const conditions = []
  if (filters.status) {
    conditions.push(eq(tickets.status, filters.status as never))
  }
  if (filters.department) {
    conditions.push(eq(tickets.department, filters.department as never))
  }
  if (filters.q?.trim()) {
    const search = `%${filters.q.trim()}%`
    conditions.push(
      or(
        like(tickets.description, search),
        like(tickets.category, search),
        like(creator.name, search),
      )!,
    )
  }
  const where = conditions.length > 0 ? and(...conditions) : undefined
  const offset = (filters.page - 1) * filters.perPage

  const totalRow = await db
    .select({ count: sql<number>`count(*)` })
    .from(tickets)
    .innerJoin(creator, eq(tickets.userId, creator.id))
    .where(where)
    .get()

  const rows = await db
    .select({
      id: tickets.id,
      uuid: tickets.uuid,
      status: tickets.status,
      department: tickets.department,
      category: tickets.category,
      description: tickets.description,
      openDate: tickets.openDate,
      periodMonth: tickets.periodMonth,
      createdAt: tickets.createdAt,
      createdByName: creator.name,
      assignedToName: assignee.name,
      closedAt: tickets.closedAt,
      elapsedDays: tickets.elapsedDays,
      tag1: tickets.tag1,
      tag2: tickets.tag2,
      tag3: tickets.tag3,
    })
    .from(tickets)
    .innerJoin(creator, eq(tickets.userId, creator.id))
    .leftJoin(assignee, eq(tickets.wipBy, assignee.id))
    .where(where)
    .orderBy(desc(tickets.createdAt), desc(tickets.id))
    .limit(filters.perPage)
    .offset(offset)
    .all()

  return {
    items: rows,
    pagination: {
      page: filters.page,
      perPage: filters.perPage,
      total: totalRow?.count ?? 0,
      totalPages: Math.max(1, Math.ceil((totalRow?.count ?? 0) / filters.perPage)),
    },
  }
}

export async function getTicketDetail(env: Env, uuid: string) {
  const db = createDb(env.DB)
  const ticket = await db
    .select({
      id: tickets.id,
      uuid: tickets.uuid,
      status: tickets.status,
      department: tickets.department,
      category: tickets.category,
      description: tickets.description,
      metadata: tickets.metadata,
      openDate: tickets.openDate,
      periodMonth: tickets.periodMonth,
      createdAt: tickets.createdAt,
      createdByName: creator.name,
      assignedToName: assignee.name,
      closedByName: closer.name,
      closedAt: tickets.closedAt,
      elapsedDays: tickets.elapsedDays,
      tag1: tickets.tag1,
      tag2: tickets.tag2,
      tag3: tickets.tag3,
    })
    .from(tickets)
    .innerJoin(creator, eq(tickets.userId, creator.id))
    .leftJoin(assignee, eq(tickets.wipBy, assignee.id))
    .leftJoin(closer, eq(tickets.closedBy, closer.id))
    .where(eq(tickets.uuid, uuid))
    .get()

  if (!ticket) return null

  const messages = await db
    .select({
      id: ticketMessages.id,
      uuid: ticketMessages.uuid,
      message: ticketMessages.message,
      internal: ticketMessages.internal,
      createdAt: ticketMessages.createdAt,
      userName: users.name,
    })
    .from(ticketMessages)
    .innerJoin(users, eq(ticketMessages.userId, users.id))
    .where(eq(ticketMessages.ticketId, ticket.id))
    .orderBy(ticketMessages.createdAt)
    .all()

  return { ...ticket, messages }
}

export async function createTicket(
  env: Env,
  input: {
    department?: TicketDepartment | null
    category?: string | null
    description: string
    tag1?: string | null
    tag2?: string | null
    tag3?: string | null
  },
  actorId: number,
) {
  const db = createDb(env.DB)
  const now = new Date().toISOString()
  const openDate = now.slice(0, 10)
  const uuid = modelUuid('tickets')

  await db.insert(tickets).values({
    uuid,
    userId: actorId,
    status: 'open',
    department: input.department ?? null,
    category: input.category || null,
    description: input.description,
    openDate,
    periodMonth: openDate.slice(0, 7),
    tag1: input.tag1 || null,
    tag2: input.tag2 || null,
    tag3: input.tag3 || null,
    elapsedDays: 0,
    createdAt: now,
  })

  return { ticketUuid: uuid }
}

export async function updateTicket(
  env: Env,
  uuid: string,
  input: {
    status?: TicketStatus
    department?: TicketDepartment | null
    category?: string | null
    description?: string
    tag1?: string | null
    tag2?: string | null
    tag3?: string | null
  },
  actorId: number,
) {
  const db = createDb(env.DB)
  const ticket = await db
    .select()
    .from(tickets)
    .where(eq(tickets.uuid, uuid))
    .get()
  if (!ticket) return { error: 'NOT_FOUND' as const }

  const now = new Date()
  const closing =
    input.status === 'donefix' ||
    input.status === 'nofix' ||
    input.status === 'expired'
  const elapsedDays = Math.max(
    0,
    Math.round(
      (now.getTime() - new Date(`${ticket.openDate}T00:00:00Z`).getTime()) /
        86_400_000,
    ),
  )

  await db
    .update(tickets)
    .set({
      status: input.status,
      department: input.department,
      category: input.category,
      description: input.description,
      tag1: input.tag1,
      tag2: input.tag2,
      tag3: input.tag3,
      wipBy: input.status === 'wip' ? actorId : ticket.wipBy,
      closedBy: closing ? actorId : null,
      closedAt: closing ? now.toISOString() : null,
      elapsedDays,
    })
    .where(eq(tickets.id, ticket.id))

  return { ok: true as const }
}

export async function addTicketMessage(
  env: Env,
  uuid: string,
  input: { message: string; internal?: boolean },
  actorId: number,
) {
  const db = createDb(env.DB)
  const ticket = await db
    .select({ id: tickets.id })
    .from(tickets)
    .where(eq(tickets.uuid, uuid))
    .get()
  if (!ticket) return { error: 'NOT_FOUND' as const }

  await db.insert(ticketMessages).values({
    uuid: modelUuid('ticket_messages'),
    ticketId: ticket.id,
    userId: actorId,
    message: input.message,
    internal: input.internal ?? false,
    createdAt: new Date().toISOString(),
  })

  return { ok: true as const }
}
