import { request } from './api'

export type CancellationStatus = 'pending' | 'rescheduled' | 'closed'
export type CanceledBy = 'student' | 'teacher' | 'centre'

export interface CancellationRow {
  id: number
  uuid: string
  classId: number
  classUuid: string
  date: string
  periodMonth: string
  canceledBy: CanceledBy
  reason: string
  newDate: string | null
  newTime: string | null
  status: CancellationStatus
  followUpAt: string | null
  followUpRemarks: string | null
  createdAt: string
  studentUuid: string
  studentName: string
  studentMode: string
  teacherUuid: string
  teacherCode: string
  teacherName: string
}

export interface CancellationListResponse {
  items: CancellationRow[]
  pagination: {
    page: number
    perPage: number
    total: number
    totalPages: number
  }
}

export interface CancellationInput {
  classUuid: string
  date: string
  canceledBy: CanceledBy
  reason: string
  newDate?: string | null
  newTime?: string | null
  followUpAt?: string | null
  followUpRemarks?: string | null
}

export interface CancellationUpdateInput {
  canceledBy?: CanceledBy
  reason?: string
  newDate?: string | null
  newTime?: string | null
  status?: CancellationStatus
  followUpAt?: string | null
  followUpRemarks?: string | null
}

export function listCancellations(params: {
  q?: string
  classUuid?: string
  studentUuid?: string
  teacherUuid?: string
  status?: string
  month?: string
  from?: string
  to?: string
  page?: number
  perPage?: number
}) {
  const search = new URLSearchParams()
  if (params.q) search.set('q', params.q)
  if (params.classUuid) search.set('classUuid', params.classUuid)
  if (params.studentUuid) search.set('studentUuid', params.studentUuid)
  if (params.teacherUuid) search.set('teacherUuid', params.teacherUuid)
  if (params.status) search.set('status', params.status)
  if (params.month) search.set('month', params.month)
  if (params.from) search.set('from', params.from)
  if (params.to) search.set('to', params.to)
  search.set('page', String(params.page ?? 1))
  search.set('perPage', String(params.perPage ?? 30))

  return request<CancellationListResponse>(
    `/cancellations?${search.toString()}`,
  )
}

export function getCancellation(uuid: string) {
  return request<CancellationRow>(`/cancellations/${uuid}`)
}

export function createCancellation(input: CancellationInput) {
  return request<{ cancellationUuid: string }>('/cancellations', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function updateCancellation(
  uuid: string,
  input: CancellationUpdateInput,
) {
  return request<{ ok: boolean }>(`/cancellations/${uuid}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
}
