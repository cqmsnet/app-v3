import { and, desc, eq, inArray, like, or, sql } from 'drizzle-orm'
import {
  broadcasts,
  classCancellations,
  classes,
  createDb,
  invoices,
  lessons,
  messageConsents,
  notificationTemplates,
  notifications,
  payouts,
  payments,
  receipts,
  students,
  teachers,
  users,
} from '@cqms/db'
import type { Env } from '../types'
import { modelUuid } from '@cqms/shared'

export const NOTIFICATION_STATUSES = [
  'pending',
  'sent',
  'failed',
  'cancelled',
] as const
export const NOTIFICATION_CHANNELS = ['whatsapp', 'email', 'in_app'] as const
export const TEMPLATE_LOCALES = ['ms', 'en'] as const
export const BROADCAST_AUDIENCES = ['students', 'teachers', 'all'] as const

export type NotificationStatus = (typeof NOTIFICATION_STATUSES)[number]
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number]
export type TemplateLocale = (typeof TEMPLATE_LOCALES)[number]
export type BroadcastAudience = (typeof BROADCAST_AUDIENCES)[number]

const MAX_ATTEMPTS = 3
const encoder = new TextEncoder()

function renderTemplate(body: string, variables: Record<string, string>) {
  return body.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key: string) =>
    variables[key] ?? '',
  )
}

export async function listNotificationTemplates(
  env: Env,
  filters: {
    q?: string
    channel?: string
    locale?: string
    status?: string
    page: number
    perPage: number
  },
) {
  const db = createDb(env.DB)
  const conditions = []
  if (filters.channel) {
    conditions.push(eq(notificationTemplates.channel, filters.channel as never))
  }
  if (filters.locale) {
    conditions.push(eq(notificationTemplates.locale, filters.locale as never))
  }
  if (filters.status) {
    conditions.push(eq(notificationTemplates.status, filters.status as never))
  }
  if (filters.q?.trim()) {
    const search = `%${filters.q.trim()}%`
    conditions.push(
      or(
        like(notificationTemplates.key, search),
        like(notificationTemplates.body, search),
      )!,
    )
  }
  const where = conditions.length > 0 ? and(...conditions) : undefined
  const offset = (filters.page - 1) * filters.perPage

  const totalRow = await db
    .select({ count: sql<number>`count(*)` })
    .from(notificationTemplates)
    .where(where)
    .get()
  const rows = await db
    .select()
    .from(notificationTemplates)
    .where(where)
    .orderBy(notificationTemplates.key, notificationTemplates.locale)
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

export async function getNotificationTemplate(env: Env, id: number) {
  const db = createDb(env.DB)
  return db
    .select()
    .from(notificationTemplates)
    .where(eq(notificationTemplates.id, id))
    .get()
}

export async function createNotificationTemplate(
  env: Env,
  input: {
    key: string
    channel: NotificationChannel
    locale: TemplateLocale
    body: string
    variables?: string | null
    status?: 'active' | 'inactive'
  },
) {
  const db = createDb(env.DB)
  const existing = await db
    .select({ id: notificationTemplates.id })
    .from(notificationTemplates)
    .where(
      and(
        eq(notificationTemplates.key, input.key),
        eq(notificationTemplates.channel, input.channel),
        eq(notificationTemplates.locale, input.locale),
      ),
    )
    .get()
  if (existing) return { error: 'TEMPLATE_EXISTS' as const }

  const now = new Date().toISOString()
  await db.insert(notificationTemplates).values({
    key: input.key,
    channel: input.channel,
    locale: input.locale,
    body: input.body,
    variables: input.variables || null,
    status: input.status ?? 'active',
    createdAt: now,
    updatedAt: now,
  })
  return { ok: true as const }
}

export async function updateNotificationTemplate(
  env: Env,
  id: number,
  input: {
    body?: string
    variables?: string | null
    status?: 'active' | 'inactive'
  },
) {
  const db = createDb(env.DB)
  const existing = await db
    .select({ id: notificationTemplates.id })
    .from(notificationTemplates)
    .where(eq(notificationTemplates.id, id))
    .get()
  if (!existing) return { error: 'NOT_FOUND' as const }

  await db
    .update(notificationTemplates)
    .set({
      body: input.body,
      variables: input.variables,
      status: input.status,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(notificationTemplates.id, id))
  return { ok: true as const }
}

async function findActiveTemplate(
  env: Env,
  key: string,
  locale: TemplateLocale,
) {
  const db = createDb(env.DB)
  const template = await db
    .select()
    .from(notificationTemplates)
    .where(
      and(
        eq(notificationTemplates.key, key),
        eq(notificationTemplates.channel, 'whatsapp'),
        eq(notificationTemplates.locale, locale),
        eq(notificationTemplates.status, 'active'),
      ),
    )
    .get()
  if (template) return template

  return db
    .select()
    .from(notificationTemplates)
    .where(
      and(
        eq(notificationTemplates.key, key),
        eq(notificationTemplates.channel, 'whatsapp'),
        eq(notificationTemplates.status, 'active'),
      ),
    )
    .orderBy(desc(notificationTemplates.locale))
    .get()
}

export async function queueNotification(
  env: Env,
  input: {
    recipient: string | null
    templateKey: string
    locale: TemplateLocale
    variables: Record<string, string>
    refType?: string | null
    refId?: string | null
    periodMonth: string
    idempotencyKey: string
  },
) {
  if (!input.recipient?.trim()) return { skipped: true as const }

  const db = createDb(env.DB)
  const template = await findActiveTemplate(env, input.templateKey, input.locale)
  if (!template) return { error: 'TEMPLATE_NOT_FOUND' as const }

  const existing = await db
    .select()
    .from(notifications)
    .where(eq(notifications.idempotencyKey, input.idempotencyKey))
    .get()
  if (existing) return { notification: existing, created: false as const }

  const body = renderTemplate(template.body, input.variables)
  const now = new Date().toISOString()
  const uuid = modelUuid('notifications')

  await db.insert(notifications).values({
    uuid,
    recipient: input.recipient,
    channel: 'whatsapp',
    templateKey: input.templateKey,
    locale: input.locale,
    payload: JSON.stringify({ body, variables: input.variables }),
    idempotencyKey: input.idempotencyKey,
    refType: input.refType ?? null,
    refId: input.refId ?? null,
    status: 'pending',
    attempts: 0,
    periodMonth: input.periodMonth,
    createdAt: now,
  })

  const notification = await db
    .select()
    .from(notifications)
    .where(eq(notifications.uuid, uuid))
    .get()

  if (notification) {
    await env.JOBS.send({
      type: 'notification',
      notificationId: notification.id,
    }).catch(() => null)
  }

  return { notification: notification!, created: true as const }
}

async function sendWhatsApp(
  env: Env,
  recipient: string,
  body: string,
) {
  if (
    env.WHATSAPP_PROVIDER === 'mock' ||
    !env.WHATSAPP_ACCESS_TOKEN ||
    !env.WHATSAPP_PHONE_NUMBER_ID
  ) {
    return {
      providerMessageId: `mock-${crypto.randomUUID()}`,
      response: JSON.stringify({ provider: 'mock', delivered: true }),
    }
  }

  const baseUrl = (
    env.WHATSAPP_API_URL || 'https://graph.facebook.com/v20.0'
  ).replace(/\/$/, '')

  const response = await fetch(
    `${baseUrl}/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: recipient,
        type: 'text',
        text: { body },
      }),
    },
  )

  const text = await response.text()
  if (!response.ok) {
    throw new Error(`WhatsApp ${response.status}: ${text.slice(0, 500)}`)
  }

  let messageId: string | null = null
  try {
    const parsed = JSON.parse(text) as {
      messages?: Array<{ id?: string }>
    }
    messageId = parsed.messages?.[0]?.id ?? null
  } catch {
    messageId = null
  }

  return { providerMessageId: messageId, response: text.slice(0, 2000) }
}

async function refreshBroadcastStatus(env: Env, broadcastUuid: string) {
  const db = createDb(env.DB)
  const rows = await db
    .select({
      status: notifications.status,
      count: sql<number>`count(*)`,
    })
    .from(notifications)
    .where(
      and(
        eq(notifications.refType, 'broadcast'),
        eq(notifications.refId, broadcastUuid),
      ),
    )
    .groupBy(notifications.status)
    .all()

  const counts = new Map(rows.map((row) => [row.status, Number(row.count)]))
  const pending = counts.get('pending') ?? 0
  const sent = counts.get('sent') ?? 0
  const failed = counts.get('failed') ?? 0
  const status = pending > 0 ? 'sending' : failed > 0 ? 'failed' : 'sent'

  await db
    .update(broadcasts)
    .set({
      status,
      sentCount: sent,
      failedCount: failed,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(broadcasts.uuid, broadcastUuid))
}

export async function processNotificationById(env: Env, id: number) {
  const db = createDb(env.DB)
  const notification = await db
    .select()
    .from(notifications)
    .where(eq(notifications.id, id))
    .get()

  if (!notification) return { error: 'NOT_FOUND' as const }
  if (notification.status === 'sent' || notification.status === 'cancelled') {
    return { ok: true as const, skipped: true }
  }

  let body = ''
  try {
    const payload = notification.payload
      ? (JSON.parse(notification.payload) as { body?: string })
      : null
    body = payload?.body ?? ''
  } catch {
    body = ''
  }

  if (!body) {
    const template = await findActiveTemplate(
      env,
      notification.templateKey,
      notification.locale,
    )
    body = template?.body ?? ''
  }

  const now = new Date().toISOString()
  const attempts = notification.attempts + 1

  try {
    const result = await sendWhatsApp(env, notification.recipient, body)
    await db
      .update(notifications)
      .set({
        status: 'sent',
        attempts,
        lastAttemptAt: now,
        sentAt: now,
        providerMessageId: result.providerMessageId,
        providerResponse: result.response,
        error: null,
        nextAttemptAt: null,
      })
      .where(eq(notifications.id, id))
    if (notification.refType === 'broadcast' && notification.refId) {
      await refreshBroadcastStatus(env, notification.refId)
    }
    return { ok: true as const, status: 'sent' as const }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    const permanent = attempts >= MAX_ATTEMPTS
    const nextAttemptAt = permanent
      ? null
      : new Date(Date.now() + attempts * 30_000).toISOString()

    await db
      .update(notifications)
      .set({
        status: permanent ? 'failed' : 'pending',
        attempts,
        lastAttemptAt: now,
        error: message.slice(0, 1000),
        nextAttemptAt,
      })
      .where(eq(notifications.id, id))

    if (!permanent) {
      await env.JOBS.send(
        { type: 'notification', notificationId: id },
        { delaySeconds: attempts * 30 },
      ).catch(() => null)
    }

    if (notification.refType === 'broadcast' && notification.refId) {
      await refreshBroadcastStatus(env, notification.refId)
    }

    return { ok: false as const, error: message, permanent }
  }
}

export async function processPendingNotifications(env: Env, limit = 20) {
  const db = createDb(env.DB)
  const rows = await db
    .select({ id: notifications.id })
    .from(notifications)
    .where(eq(notifications.status, 'pending'))
    .orderBy(notifications.id)
    .limit(limit)
    .all()

  const results = []
  for (const row of rows) {
    results.push(await processNotificationById(env, row.id))
  }
  return { processed: rows.length, results }
}

export async function retryNotification(env: Env, uuid: string) {
  const db = createDb(env.DB)
  const row = await db
    .select()
    .from(notifications)
    .where(eq(notifications.uuid, uuid))
    .get()
  if (!row) return { error: 'NOT_FOUND' as const }

  await db
    .update(notifications)
    .set({
      status: 'pending',
      attempts: 0,
      error: null,
      nextAttemptAt: null,
    })
    .where(eq(notifications.id, row.id))

  await env.JOBS.send({
    type: 'notification',
    notificationId: row.id,
  }).catch(() => null)

  return { ok: true as const }
}

export async function listNotifications(
  env: Env,
  filters: {
    status?: string
    channel?: string
    templateKey?: string
    q?: string
    page: number
    perPage: number
  },
) {
  const db = createDb(env.DB)
  const conditions = []
  if (filters.status) {
    conditions.push(eq(notifications.status, filters.status as never))
  }
  if (filters.channel) {
    conditions.push(eq(notifications.channel, filters.channel as never))
  }
  if (filters.templateKey) {
    conditions.push(eq(notifications.templateKey, filters.templateKey))
  }
  if (filters.q?.trim()) {
    const search = `%${filters.q.trim()}%`
    conditions.push(
      or(
        like(notifications.recipient, search),
        like(notifications.templateKey, search),
      )!,
    )
  }
  const where = conditions.length > 0 ? and(...conditions) : undefined
  const offset = (filters.page - 1) * filters.perPage

  const totalRow = await db
    .select({ count: sql<number>`count(*)` })
    .from(notifications)
    .where(where)
    .get()
  const rows = await db
    .select()
    .from(notifications)
    .where(where)
    .orderBy(desc(notifications.createdAt), desc(notifications.id))
    .limit(filters.perPage)
    .offset(offset)
    .all()

  const statusRows = await db
    .select({
      status: notifications.status,
      count: sql<number>`count(*)`,
    })
    .from(notifications)
    .groupBy(notifications.status)
    .all()

  return {
    items: rows,
    statusCounts: {
      pending: Number(statusRows.find((r) => r.status === 'pending')?.count ?? 0),
      sent: Number(statusRows.find((r) => r.status === 'sent')?.count ?? 0),
      failed: Number(statusRows.find((r) => r.status === 'failed')?.count ?? 0),
      cancelled: Number(
        statusRows.find((r) => r.status === 'cancelled')?.count ?? 0,
      ),
    },
    pagination: {
      page: filters.page,
      perPage: filters.perPage,
      total: totalRow?.count ?? 0,
      totalPages: Math.max(1, Math.ceil((totalRow?.count ?? 0) / filters.perPage)),
    },
  }
}

export async function listConsents(env: Env, q?: string) {
  const db = createDb(env.DB)
  const where = q?.trim()
    ? like(messageConsents.phone, `%${q.trim()}%`)
    : undefined
  return db
    .select()
    .from(messageConsents)
    .where(where)
    .orderBy(desc(messageConsents.updatedAt))
    .limit(200)
    .all()
}

export async function upsertConsent(
  env: Env,
  input: { phone: string; optOutBroadcast: boolean; note?: string | null },
) {
  const db = createDb(env.DB)
  const now = new Date().toISOString()
  await db
    .insert(messageConsents)
    .values({
      phone: input.phone,
      optOutBroadcast: input.optOutBroadcast,
      note: input.note || null,
      updatedAt: now,
      createdAt: now,
    })
    .onConflictDoUpdate({
      target: messageConsents.phone,
      set: {
        optOutBroadcast: input.optOutBroadcast,
        note: input.note || null,
        updatedAt: now,
      },
    })
  return { ok: true as const }
}

async function broadcastRecipients(env: Env, audience: BroadcastAudience) {
  const db = createDb(env.DB)
  const recipients = new Map<string, { phone: string; name: string }>()

  if (audience === 'students' || audience === 'all') {
    const rows = await db
      .select({ phone: users.phone, name: users.name })
      .from(students)
      .innerJoin(users, eq(students.userId, users.id))
      .where(eq(students.status, 'active'))
      .all()
    for (const row of rows) {
      if (row.phone) recipients.set(row.phone, row)
    }
  }

  if (audience === 'teachers' || audience === 'all') {
    const rows = await db
      .select({ phone: users.phone, name: users.name })
      .from(teachers)
      .innerJoin(users, eq(teachers.userId, users.id))
      .where(eq(teachers.status, 'active'))
      .all()
    for (const row of rows) {
      if (row.phone) recipients.set(row.phone, row)
    }
  }

  const optedOut = await db
    .select({ phone: messageConsents.phone })
    .from(messageConsents)
    .where(eq(messageConsents.optOutBroadcast, true))
    .all()
  const optOutSet = new Set(optedOut.map((row) => row.phone))

  return [...recipients.values()].filter((row) => !optOutSet.has(row.phone))
}

export async function previewBroadcast(
  env: Env,
  audience: BroadcastAudience,
) {
  const recipients = await broadcastRecipients(env, audience)
  return {
    audience,
    recipientCount: recipients.length,
    sample: recipients.slice(0, 10).map((row) => ({
      name: row.name,
      phone: `${row.phone.slice(0, 4)}***${row.phone.slice(-3)}`,
    })),
  }
}

export async function sendBroadcast(
  env: Env,
  input: {
    title: string
    message: string
    audience: BroadcastAudience
    locale: TemplateLocale
    templateKey?: string
  },
  actorId: number,
) {
  const db = createDb(env.DB)
  const templateKey = input.templateKey || 'broadcast.announcement'
  const recipients = await broadcastRecipients(env, input.audience)
  const uuid = modelUuid('broadcasts')
  const now = new Date().toISOString()
  const body = renderTemplate(
    (
      await findActiveTemplate(env, templateKey, input.locale)
    )?.body ?? '{{message}}',
    { message: input.message },
  )

  await db.insert(broadcasts).values({
    uuid,
    title: input.title,
    templateKey,
    locale: input.locale,
    body,
    audience: input.audience,
    status: 'sending',
    recipientCount: recipients.length,
    createdBy: actorId,
    createdAt: now,
    updatedAt: now,
  })

  let queued = 0
  const periodMonth = now.slice(0, 7)
  for (const recipient of recipients) {
    const result = await queueNotification(env, {
      recipient: recipient.phone,
      templateKey,
      locale: input.locale,
      variables: { message: input.message },
      refType: 'broadcast',
      refId: uuid,
      periodMonth,
      idempotencyKey: `broadcast-${uuid}-${recipient.phone}`,
    })
    if ('notification' in result) queued += 1
  }

  await db
    .update(broadcasts)
    .set({ updatedAt: new Date().toISOString() })
    .where(eq(broadcasts.uuid, uuid))

  return { broadcastUuid: uuid, recipientCount: recipients.length, queued }
}

export async function listBroadcasts(env: Env) {
  const db = createDb(env.DB)
  const rows = await db
    .select()
    .from(broadcasts)
    .orderBy(desc(broadcasts.createdAt))
    .limit(100)
    .all()

  const ids = rows.map((row) => row.uuid)
  const countRows = ids.length
    ? await db
        .select({
          refId: notifications.refId,
          status: notifications.status,
          count: sql<number>`count(*)`,
        })
        .from(notifications)
        .where(
          and(
            eq(notifications.refType, 'broadcast'),
            inArray(notifications.refId, ids),
          ),
        )
        .groupBy(notifications.refId, notifications.status)
        .all()
    : []

  const counts = new Map<string, Map<string, number>>()
  for (const row of countRows) {
    if (!row.refId) continue
    const current = counts.get(row.refId) ?? new Map<string, number>()
    current.set(row.status, Number(row.count))
    counts.set(row.refId, current)
  }

  return rows.map((row) => {
    const current = counts.get(row.uuid)
    const sentCount = current?.get('sent') ?? 0
    const failedCount = current?.get('failed') ?? 0
    const pendingCount = current?.get('pending') ?? 0
    return {
      ...row,
      status: pendingCount > 0 ? 'sending' : failedCount > 0 ? 'failed' : 'sent',
      sentCount,
      failedCount,
      pendingCount,
    }
  })
}

export async function handleWhatsAppWebhook(env: Env, payload: unknown) {
  const db = createDb(env.DB)
  const data = payload as {
    entry?: Array<{
      changes?: Array<{
        value?: {
          statuses?: Array<{
            id?: string
            status?: string
            timestamp?: string
            errors?: unknown
          }>
        }
      }>
    }>
  }

  let processed = 0
  for (const entry of data.entry ?? []) {
    for (const change of entry.changes ?? []) {
      for (const status of change.value?.statuses ?? []) {
        if (!status.id) continue
        const row = await db
          .select({ id: notifications.id })
          .from(notifications)
          .where(eq(notifications.providerMessageId, status.id))
          .get()
        if (!row) continue

        const failed = status.status === 'failed'
        await db
          .update(notifications)
          .set({
            status: failed ? 'failed' : 'sent',
            providerResponse: JSON.stringify(payload).slice(0, 2000),
            error: failed ? JSON.stringify(status.errors ?? {}).slice(0, 1000) : null,
          })
          .where(eq(notifications.id, row.id))
        processed += 1
      }
    }
  }

  return { ok: true as const, processed }
}

export async function verifyWhatsAppSignature(
  env: Env,
  rawBody: string,
  signature: string | undefined,
) {
  if (!env.WHATSAPP_APP_SECRET) return true
  if (!signature) return false

  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(env.WHATSAPP_APP_SECRET),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const digest = await crypto.subtle.sign('HMAC', key, encoder.encode(rawBody))
  const expected = `sha256=${Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('')}`

  return signature === expected
}

async function safeQueue(
  env: Env,
  input: Parameters<typeof queueNotification>[1],
) {
  try {
    await queueNotification(env, input)
  } catch (error) {
    console.error(
      JSON.stringify({
        level: 'error',
        message: 'Notification trigger failed',
        templateKey: input.templateKey,
        error: error instanceof Error ? error.message : String(error),
      }),
    )
  }
}

export async function queueInvoiceIssuedNotification(env: Env, uuid: string) {
  const db = createDb(env.DB)
  const row = await db
    .select({
      uuid: invoices.uuid,
      periodMonth: invoices.periodMonth,
      amountSen: invoices.amountSen,
      phone: users.phone,
      name: users.name,
      locale: users.locale,
    })
    .from(invoices)
    .innerJoin(students, eq(invoices.studentId, students.id))
    .innerJoin(users, eq(students.userId, users.id))
    .where(eq(invoices.uuid, uuid))
    .get()
  if (!row) return
  await safeQueue(env, {
    recipient: row.phone,
    templateKey: 'invoice.issued',
    locale: row.locale === 'en' ? 'en' : 'ms',
    variables: {
      name: row.name,
      period: row.periodMonth,
      amount: (row.amountSen / 100).toFixed(2),
      reference: row.uuid.slice(0, 8),
    },
    refType: 'invoice',
    refId: row.uuid,
    periodMonth: row.periodMonth,
    idempotencyKey: `invoice-issued-${row.uuid}`,
  })
}

export async function queuePaymentReceivedNotification(env: Env, uuid: string) {
  const db = createDb(env.DB)
  const row = await db
    .select({
      uuid: payments.uuid,
      amountSen: payments.amountSen,
      status: payments.status,
      phone: users.phone,
      name: users.name,
      locale: users.locale,
      invoicePeriodMonth: invoices.periodMonth,
      receiptNumber: receipts.receiptNumber,
    })
    .from(payments)
    .innerJoin(students, eq(payments.studentId, students.id))
    .innerJoin(users, eq(students.userId, users.id))
    .leftJoin(invoices, eq(payments.invoiceId, invoices.id))
    .leftJoin(receipts, eq(receipts.paymentId, payments.id))
    .where(eq(payments.uuid, uuid))
    .get()
  if (!row || row.status !== 'succeeded') return
  await safeQueue(env, {
    recipient: row.phone,
    templateKey: 'payment.received',
    locale: row.locale === 'en' ? 'en' : 'ms',
    variables: {
      name: row.name,
      amount: (row.amountSen / 100).toFixed(2),
      period: row.invoicePeriodMonth ?? '',
      receipt: row.receiptNumber ?? '',
    },
    refType: 'payment',
    refId: row.uuid,
    periodMonth: row.invoicePeriodMonth ?? new Date().toISOString().slice(0, 7),
    idempotencyKey: `payment-received-${row.uuid}`,
  })
}

export async function queueLessonScoredNotification(env: Env, uuid: string) {
  const db = createDb(env.DB)
  const row = await db
    .select({
      uuid: lessons.uuid,
      date: lessons.date,
      grade: lessons.grade,
      moduleName: lessons.moduleName,
      periodMonth: lessons.periodMonth,
      phone: users.phone,
      name: users.name,
      locale: users.locale,
    })
    .from(lessons)
    .innerJoin(students, eq(lessons.studentId, students.id))
    .innerJoin(users, eq(students.userId, users.id))
    .where(eq(lessons.uuid, uuid))
    .get()
  if (!row) return
  await safeQueue(env, {
    recipient: row.phone,
    templateKey: 'lesson.scored',
    locale: row.locale === 'en' ? 'en' : 'ms',
    variables: {
      name: row.name,
      date: row.date,
      grade: row.grade ?? '',
      module: row.moduleName ?? '',
    },
    refType: 'lesson',
    refId: row.uuid,
    periodMonth: row.periodMonth,
    idempotencyKey: `lesson-scored-${row.uuid}`,
  })
}

export async function queueCancellationNotification(env: Env, uuid: string) {
  const db = createDb(env.DB)
  const row = await db
    .select({
      uuid: classCancellations.uuid,
      date: classCancellations.date,
      reason: classCancellations.reason,
      newDate: classCancellations.newDate,
      newTime: classCancellations.newTime,
      periodMonth: classCancellations.periodMonth,
      phone: users.phone,
      name: users.name,
      locale: users.locale,
    })
    .from(classCancellations)
    .innerJoin(classes, eq(classCancellations.classId, classes.id))
    .innerJoin(students, eq(classes.studentId, students.id))
    .innerJoin(users, eq(students.userId, users.id))
    .where(eq(classCancellations.uuid, uuid))
    .get()
  if (!row) return
  const rescheduled = Boolean(row.newDate)
  await safeQueue(env, {
    recipient: row.phone,
    templateKey: rescheduled ? 'lesson.rescheduled' : 'lesson.cancelled',
    locale: row.locale === 'en' ? 'en' : 'ms',
    variables: {
      name: row.name,
      date: row.date,
      reason: row.reason,
      newDate: row.newDate ?? '',
      newTime: row.newTime ?? '',
    },
    refType: 'cancellation',
    refId: row.uuid,
    periodMonth: row.periodMonth,
    idempotencyKey: `cancellation-${row.uuid}-${row.newDate ?? 'cancelled'}`,
  })
}

export async function queuePayoutPaidNotification(env: Env, uuid: string) {
  const db = createDb(env.DB)
  const row = await db
    .select({
      uuid: payouts.uuid,
      periodMonth: payouts.periodMonth,
      amountSen: payouts.amountSen,
      paymentReference: payouts.paymentReference,
      phone: users.phone,
      name: users.name,
      locale: users.locale,
    })
    .from(payouts)
    .innerJoin(teachers, eq(payouts.teacherId, teachers.id))
    .innerJoin(users, eq(teachers.userId, users.id))
    .where(eq(payouts.uuid, uuid))
    .get()
  if (!row) return
  await safeQueue(env, {
    recipient: row.phone,
    templateKey: 'payout.paid',
    locale: row.locale === 'en' ? 'en' : 'ms',
    variables: {
      name: row.name,
      period: row.periodMonth,
      amount: (row.amountSen / 100).toFixed(2),
      reference: row.paymentReference ?? '',
    },
    refType: 'payout',
    refId: row.uuid,
    periodMonth: row.periodMonth,
    idempotencyKey: `payout-paid-${row.uuid}`,
  })
}
