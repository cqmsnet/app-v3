import { Hono } from 'hono'
import { z } from 'zod'
import { errorResponse } from '../lib/errors'
import { ok } from '../lib/response'
import { requireRoles } from '../middleware/auth'
import { findInternalUserId } from '../services/auth'
import {
  BROADCAST_AUDIENCES,
  createNotificationTemplate,
  getNotificationTemplate,
  handleWhatsAppWebhook,
  listBroadcasts,
  listConsents,
  listNotifications,
  listNotificationTemplates,
  NOTIFICATION_CHANNELS,
  NOTIFICATION_STATUSES,
  previewBroadcast,
  processPendingNotifications,
  queueNotification,
  retryNotification,
  sendBroadcast,
  TEMPLATE_LOCALES,
  updateNotificationTemplate,
  upsertConsent,
  verifyWhatsAppSignature,
} from '../services/notifications'
import type { AppEnv } from '../types'
import { uuidSchema } from '../lib/schemas'

const templateQuerySchema = z.object({
  q: z.string().optional(),
  channel: z.enum(NOTIFICATION_CHANNELS).optional(),
  locale: z.enum(TEMPLATE_LOCALES).optional(),
  status: z.enum(['active', 'inactive']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  perPage: z.coerce.number().int().min(1).max(100).default(50),
})

const templateCreateSchema = z.object({
  key: z.string().trim().min(1).max(80),
  channel: z.enum(NOTIFICATION_CHANNELS),
  locale: z.enum(TEMPLATE_LOCALES),
  body: z.string().trim().min(1),
  variables: z.string().nullable().optional(),
  status: z.enum(['active', 'inactive']).optional(),
})

const templateUpdateSchema = z.object({
  body: z.string().trim().min(1).optional(),
  variables: z.string().nullable().optional(),
  status: z.enum(['active', 'inactive']).optional(),
})

const notificationQuerySchema = z.object({
  status: z.enum(NOTIFICATION_STATUSES).optional(),
  channel: z.enum(NOTIFICATION_CHANNELS).optional(),
  templateKey: z.string().optional(),
  q: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  perPage: z.coerce.number().int().min(1).max(100).default(30),
})

const consentSchema = z.object({
  phone: z.string().trim().min(5),
  optOutBroadcast: z.boolean(),
  note: z.string().trim().nullable().optional(),
})

const broadcastPreviewSchema = z.object({
  audience: z.enum(BROADCAST_AUDIENCES),
})

const broadcastSendSchema = z.object({
  title: z.string().trim().min(1),
  message: z.string().trim().min(1),
  audience: z.enum(BROADCAST_AUDIENCES),
  locale: z.enum(TEMPLATE_LOCALES),
  templateKey: z.string().trim().optional(),
})

const retrySchema = z.object({
  uuid: uuidSchema,
})

const errorMessages: Record<string, string> = {
  TEMPLATE_EXISTS: 'Templat untuk kombinasi ini sudah wujud.',
  TEMPLATE_NOT_FOUND: 'Templat tidak ditemui.',
  NOT_FOUND: 'Rekod tidak ditemui.',
}

export const notificationRoutes = new Hono<AppEnv>()

notificationRoutes.use('/notification-templates', requireRoles('operations_admin'))
notificationRoutes.use('/notification-templates/*', requireRoles('operations_admin'))
notificationRoutes.use('/notifications', requireRoles('operations_admin'))
notificationRoutes.use('/notifications/*', requireRoles('operations_admin'))

notificationRoutes.get('/notification-templates', async (c) => {
  const parsed = templateQuerySchema.safeParse(c.req.query())
  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Penapis templat tidak sah.',
    )
  }
  return ok(c, await listNotificationTemplates(c.env, parsed.data))
})

notificationRoutes.get('/notification-templates/:id', async (c) => {
  const id = Number(c.req.param('id'))
  if (!Number.isInteger(id) || id <= 0) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'ID templat tidak sah.',
    )
  }
  const row = await getNotificationTemplate(c.env, id)
  if (!row) {
    return errorResponse(
      c,
      404,
      'NOT_FOUND',
      'notifications.templateNotFound',
      errorMessages.NOT_FOUND ?? 'Templat tidak ditemui.',
    )
  }
  return ok(c, row)
})

notificationRoutes.post('/notification-templates', async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = templateCreateSchema.safeParse(body)
  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Templat tidak lengkap atau tidak sah.',
    )
  }
  const result = await createNotificationTemplate(c.env, parsed.data)
  if ('error' in result) {
    const code = result.error ?? 'TEMPLATE_EXISTS'
    return errorResponse(
      c,
      409,
      code,
      'notifications.templateFailed',
      errorMessages[code] ?? 'Templat tidak dapat dicipta.',
    )
  }
  return ok(c, result, 201)
})

notificationRoutes.patch('/notification-templates/:id', async (c) => {
  const id = Number(c.req.param('id'))
  const body = await c.req.json().catch(() => null)
  const parsed = templateUpdateSchema.safeParse(body)
  if (!parsed.success || !Number.isInteger(id) || id <= 0) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Templat tidak sah.',
    )
  }
  const result = await updateNotificationTemplate(c.env, id, parsed.data)
  if ('error' in result) {
    return errorResponse(
      c,
      404,
      'NOT_FOUND',
      'notifications.templateFailed',
      errorMessages.NOT_FOUND ?? 'Templat tidak ditemui.',
    )
  }
  return ok(c, result)
})

notificationRoutes.get('/notifications', async (c) => {
  const parsed = notificationQuerySchema.safeParse(c.req.query())
  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Penapis notifikasi tidak sah.',
    )
  }
  return ok(c, await listNotifications(c.env, parsed.data))
})

notificationRoutes.post('/notifications/retry', async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = retrySchema.safeParse(body)
  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'UUID notifikasi tidak sah.',
    )
  }
  const result = await retryNotification(c.env, parsed.data.uuid)
  if ('error' in result) {
    return errorResponse(
      c,
      404,
      'NOT_FOUND',
      'notifications.retryFailed',
      errorMessages.NOT_FOUND ?? 'Notifikasi tidak ditemui.',
    )
  }
  return ok(c, result)
})

notificationRoutes.post('/notifications/process', async (c) => {
  return ok(c, await processPendingNotifications(c.env, 50))
})

notificationRoutes.get('/notifications/consents', async (c) => {
  return ok(c, await listConsents(c.env, c.req.query('q')))
})

notificationRoutes.post('/notifications/consents', async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = consentSchema.safeParse(body)
  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Maklumat persetujuan tidak sah.',
    )
  }
  return ok(c, await upsertConsent(c.env, parsed.data))
})

notificationRoutes.post('/notifications/broadcasts/preview', async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = broadcastPreviewSchema.safeParse(body)
  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Audience siaran tidak sah.',
    )
  }
  return ok(c, await previewBroadcast(c.env, parsed.data.audience))
})

notificationRoutes.post('/notifications/broadcasts', async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = broadcastSendSchema.safeParse(body)
  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Maklumat siaran tidak lengkap atau tidak sah.',
    )
  }
  const session = c.get('session')!
  const actorId = (await findInternalUserId(c.env, session.user.id)) ?? 0
  return ok(c, await sendBroadcast(c.env, parsed.data, actorId), 201)
})

notificationRoutes.get('/notifications/broadcasts', async (c) => {
  return ok(c, await listBroadcasts(c.env))
})

notificationRoutes.post('/notifications/test', async (c) => {
  const body = await c.req.json().catch(() => null)
  const schema = z.object({
    recipient: z.string().trim().min(5),
    templateKey: z.string().trim().min(1),
    locale: z.enum(TEMPLATE_LOCALES),
    variables: z.record(z.string(), z.string()).optional(),
  })
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Ujian notifikasi tidak sah.',
    )
  }
  const result = await queueNotification(c.env, {
    recipient: parsed.data.recipient,
    templateKey: parsed.data.templateKey,
    locale: parsed.data.locale,
    variables: parsed.data.variables ?? {},
    periodMonth: new Date().toISOString().slice(0, 7),
    idempotencyKey: `test-${crypto.randomUUID()}`,
  })
  return ok(c, result, 201)
})

export const whatsappWebhookRoutes = new Hono<AppEnv>()

whatsappWebhookRoutes.get('/webhooks/whatsapp', (c) => {
  const mode = c.req.query('hub.mode')
  const token = c.req.query('hub.verify_token')
  const challenge = c.req.query('hub.challenge')

  if (
    mode === 'subscribe' &&
    (!c.env.WHATSAPP_VERIFY_TOKEN || token === c.env.WHATSAPP_VERIFY_TOKEN)
  ) {
    return c.text(challenge ?? 'ok')
  }
  return c.text('forbidden', 403)
})

whatsappWebhookRoutes.post('/webhooks/whatsapp', async (c) => {
  const raw = await c.req.text()
  const signature = c.req.header('x-hub-signature-256')
  const valid = await verifyWhatsAppSignature(c.env, raw, signature)

  if (!valid) return c.json({ error: 'INVALID_SIGNATURE' }, 401)

  let payload: unknown
  try {
    payload = JSON.parse(raw)
  } catch {
    return c.json({ error: 'INVALID_PAYLOAD' }, 400)
  }

  return c.json(await handleWhatsAppWebhook(c.env, payload))
})
