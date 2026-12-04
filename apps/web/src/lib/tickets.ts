import { request } from './api'

export type TicketStatus = 'open' | 'wip' | 'donefix' | 'nofix' | 'expired'
export type TicketDepartment = 'admin' | 'sales' | 'finance' | 'tech'

export interface TicketRow {
  id: number
  uuid: string
  status: TicketStatus
  department: TicketDepartment | null
  category: string | null
  description: string
  openDate: string
  periodMonth: string
  createdAt: string
  createdByName: string
  assignedToName: string | null
  closedAt: string | null
  elapsedDays: number | null
  tag1: string | null
  tag2: string | null
  tag3: string | null
}

export interface TicketDetail extends TicketRow {
  metadata: string | null
  closedByName: string | null
  messages: Array<{
    id: number
    uuid: string
    message: string
    internal: boolean
    createdAt: string
    userName: string
  }>
}

export interface TicketListResponse {
  items: TicketRow[]
  pagination: {
    page: number
    perPage: number
    total: number
    totalPages: number
  }
}

export function listTickets(params: {
  q?: string
  status?: string
  department?: string
  page?: number
  perPage?: number
}) {
  const search = new URLSearchParams()
  if (params.q) search.set('q', params.q)
  if (params.status) search.set('status', params.status)
  if (params.department) search.set('department', params.department)
  search.set('page', String(params.page ?? 1))
  search.set('perPage', String(params.perPage ?? 30))
  return request<TicketListResponse>(`/tickets?${search.toString()}`)
}

export function getTicket(uuid: string) {
  return request<TicketDetail>(`/tickets/${uuid}`)
}

export function createTicket(input: {
  department?: TicketDepartment | null
  category?: string | null
  description: string
  tag1?: string | null
  tag2?: string | null
  tag3?: string | null
}) {
  return request<{ ticketUuid: string }>('/tickets', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function updateTicket(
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
) {
  return request<{ ok: boolean }>(`/tickets/${uuid}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
}

export function addTicketMessage(
  uuid: string,
  input: { message: string; internal?: boolean },
) {
  return request<{ ok: boolean }>(`/tickets/${uuid}/messages`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
}
