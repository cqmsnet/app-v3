import { request } from './api'

export type NotificationStatus = 'pending' | 'sent' | 'failed' | 'cancelled'
export type NotificationChannel = 'whatsapp' | 'email' | 'in_app'
export type TemplateLocale = 'ms' | 'en'
export type BroadcastAudience = 'students' | 'teachers' | 'all'

export interface NotificationTemplateRow {
  id: number
  key: string
  channel: NotificationChannel
  locale: TemplateLocale
  body: string
  variables: string | null
  status: 'active' | 'inactive'
  createdAt: string
  updatedAt: string
}

export interface NotificationRow {
  id: number
  uuid: string
  recipient: string
  channel: NotificationChannel
  templateKey: string
  locale: TemplateLocale
  payload: string | null
  idempotencyKey: string | null
  refType: string | null
  refId: string | null
  providerMessageId: string | null
  providerResponse: string | null
  status: NotificationStatus
  attempts: number
  error: string | null
  periodMonth: string
  lastAttemptAt: string | null
  nextAttemptAt: string | null
  sentAt: string | null
  createdAt: string
}

export interface NotificationListResponse {
  items: NotificationRow[]
  statusCounts: {
    pending: number
    sent: number
    failed: number
    cancelled: number
  }
  pagination: {
    page: number
    perPage: number
    total: number
    totalPages: number
  }
}

export interface BroadcastRow {
  id: number
  uuid: string
  title: string
  templateKey: string
  locale: TemplateLocale
  audience: BroadcastAudience
  status: string
  recipientCount: number
  sentCount: number
  failedCount: number
  pendingCount: number
  createdAt: string
}

export function listTemplates(params: {
  q?: string
  channel?: string
  locale?: string
  status?: string
  page?: number
  perPage?: number
}) {
  const search = new URLSearchParams()
  if (params.q) search.set('q', params.q)
  if (params.channel) search.set('channel', params.channel)
  if (params.locale) search.set('locale', params.locale)
  if (params.status) search.set('status', params.status)
  search.set('page', String(params.page ?? 1))
  search.set('perPage', String(params.perPage ?? 50))
  return request<{
    items: NotificationTemplateRow[]
    pagination: {
      page: number
      perPage: number
      total: number
      totalPages: number
    }
  }>(`/notification-templates?${search.toString()}`)
}

export function createTemplate(input: {
  key: string
  channel: NotificationChannel
  locale: TemplateLocale
  body: string
  variables?: string | null
  status?: 'active' | 'inactive'
}) {
  return request<{ ok: boolean }>('/notification-templates', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function updateTemplate(
  id: number,
  input: {
    body?: string
    variables?: string | null
    status?: 'active' | 'inactive'
  },
) {
  return request<{ ok: boolean }>(`/notification-templates/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
}

export function listNotifications(params: {
  status?: string
  channel?: string
  templateKey?: string
  q?: string
  page?: number
  perPage?: number
}) {
  const search = new URLSearchParams()
  if (params.status) search.set('status', params.status)
  if (params.channel) search.set('channel', params.channel)
  if (params.templateKey) search.set('templateKey', params.templateKey)
  if (params.q) search.set('q', params.q)
  search.set('page', String(params.page ?? 1))
  search.set('perPage', String(params.perPage ?? 30))
  return request<NotificationListResponse>(`/notifications?${search.toString()}`)
}

export function retryNotification(uuid: string) {
  return request<{ ok: boolean }>('/notifications/retry', {
    method: 'POST',
    body: JSON.stringify({ uuid }),
  })
}

export function processNotifications() {
  return request<{ processed: number }>('/notifications/process', {
    method: 'POST',
    body: JSON.stringify({}),
  })
}

export function listConsents(q?: string) {
  const search = q ? `?q=${encodeURIComponent(q)}` : ''
  return request<
    Array<{
      id: number
      phone: string
      optOutBroadcast: boolean
      note: string | null
      updatedAt: string
      createdAt: string
    }>
  >(`/notifications/consents${search}`)
}

export function upsertConsent(input: {
  phone: string
  optOutBroadcast: boolean
  note?: string | null
}) {
  return request<{ ok: boolean }>('/notifications/consents', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function previewBroadcast(audience: BroadcastAudience) {
  return request<{
    audience: BroadcastAudience
    recipientCount: number
    sample: Array<{ name: string; phone: string }>
  }>('/notifications/broadcasts/preview', {
    method: 'POST',
    body: JSON.stringify({ audience }),
  })
}

export function sendBroadcast(input: {
  title: string
  message: string
  audience: BroadcastAudience
  locale: TemplateLocale
  templateKey?: string
}) {
  return request<{
    broadcastUuid: string
    recipientCount: number
    queued: number
  }>('/notifications/broadcasts', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function listBroadcasts() {
  return request<BroadcastRow[]>('/notifications/broadcasts')
}

export function sendTestNotification(input: {
  recipient: string
  templateKey: string
  locale: TemplateLocale
  variables?: Record<string, string>
}) {
  return request<{ notification?: NotificationRow; created?: boolean }>(
    '/notifications/test',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
  )
}
