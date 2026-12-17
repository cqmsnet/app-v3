import { Hono } from 'hono'
import { z } from 'zod'
import { errorResponse } from '../lib/errors'
import { ok } from '../lib/response'
import { requireRoles } from '../middleware/auth'
import { findInternalUserId } from '../services/auth'
import {
  addTicketMessage,
  createTicket,
  getTicketDetail,
  listTickets,
  TICKET_DEPARTMENTS,
  TICKET_STATUSES,
  updateTicket,
} from '../services/tickets'
import type { AppEnv } from '../types'

const listQuerySchema = z.object({
  q: z.string().optional(),
  status: z.enum(TICKET_STATUSES).optional(),
  department: z.enum(TICKET_DEPARTMENTS).optional(),
  page: z.coerce.number().int().min(1).default(1),
  perPage: z.coerce.number().int().min(1).max(100).default(30),
})

const createSchema = z.object({
  department: z.enum(TICKET_DEPARTMENTS).nullable().optional(),
  category: z.string().trim().nullable().optional(),
  description: z.string().trim().min(1),
  tag1: z.string().trim().nullable().optional(),
  tag2: z.string().trim().nullable().optional(),
  tag3: z.string().trim().nullable().optional(),
})

const updateSchema = z.object({
  status: z.enum(TICKET_STATUSES).optional(),
  department: z.enum(TICKET_DEPARTMENTS).nullable().optional(),
  category: z.string().trim().nullable().optional(),
  description: z.string().trim().min(1).optional(),
  tag1: z.string().trim().nullable().optional(),
  tag2: z.string().trim().nullable().optional(),
  tag3: z.string().trim().nullable().optional(),
})

const messageSchema = z.object({
  message: z.string().trim().min(1),
  internal: z.boolean().optional(),
})

export const ticketRoutes = new Hono<AppEnv>()

ticketRoutes.use('/tickets', requireRoles('operations_admin'))
ticketRoutes.use('/tickets/*', requireRoles('operations_admin'))

ticketRoutes.get('/tickets', async (c) => {
  const parsed = listQuerySchema.safeParse(c.req.query())
  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Penapis tiket tidak sah.',
    )
  }
  return ok(c, await listTickets(c.env, parsed.data))
})

ticketRoutes.get('/tickets/:uuid', async (c) => {
  const detail = await getTicketDetail(c.env, c.req.param('uuid'))
  if (!detail) {
    return errorResponse(
      c,
      404,
      'NOT_FOUND',
      'tickets.notFound',
      'Tiket tidak ditemui.',
    )
  }
  return ok(c, detail)
})

ticketRoutes.post('/tickets', async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = createSchema.safeParse(body)
  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Tiket tidak lengkap atau tidak sah.',
    )
  }
  const session = c.get('session')!
  const actorId = (await findInternalUserId(c.env, session.user.id)) ?? 0
  return ok(c, await createTicket(c.env, parsed.data, actorId), 201)
})

ticketRoutes.patch('/tickets/:uuid', async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = updateSchema.safeParse(body)
  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Kemas kini tiket tidak sah.',
    )
  }
  const session = c.get('session')!
  const actorId = (await findInternalUserId(c.env, session.user.id)) ?? 0
  const result = await updateTicket(c.env, c.req.param('uuid'), parsed.data, actorId)
  if ('error' in result) {
    return errorResponse(
      c,
      404,
      'NOT_FOUND',
      'tickets.updateFailed',
      'Tiket tidak ditemui.',
    )
  }
  return ok(c, result)
})

ticketRoutes.post('/tickets/:uuid/messages', async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = messageSchema.safeParse(body)
  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Mesej tiket tidak sah.',
    )
  }
  const session = c.get('session')!
  const actorId = (await findInternalUserId(c.env, session.user.id)) ?? 0
  const result = await addTicketMessage(c.env, c.req.param('uuid'), parsed.data, actorId)
  if ('error' in result) {
    return errorResponse(
      c,
      404,
      'NOT_FOUND',
      'tickets.messageFailed',
      'Tiket tidak ditemui.',
    )
  }
  return ok(c, result, 201)
})
