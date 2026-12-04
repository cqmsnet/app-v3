import { request } from './api'
import type { LessonFormInput } from './lessons'

export type CorrectionStatus = 'pending' | 'approved' | 'rejected'

export interface CorrectionRow {
  id: number
  uuid: string
  lessonUuid: string
  lessonDate: string
  lessonPeriodMonth: string
  reason: string
  proposed: string
  status: CorrectionStatus
  decisionNote: string | null
  decidedAt: string | null
  createdAt: string
  studentUuid: string
  studentName: string
  teacherUuid: string
  teacherCode: string
  teacherName: string
  requestedByName: string | null
  decidedByName: string | null
  classUuid: string
}

export interface CorrectionListResponse {
  items: CorrectionRow[]
  pagination: {
    page: number
    perPage: number
    total: number
    totalPages: number
  }
}

export function listCorrections(params: {
  status?: string
  lessonUuid?: string
  teacherUuid?: string
  q?: string
  page?: number
  perPage?: number
}) {
  const search = new URLSearchParams()
  if (params.status) search.set('status', params.status)
  if (params.lessonUuid) search.set('lessonUuid', params.lessonUuid)
  if (params.teacherUuid) search.set('teacherUuid', params.teacherUuid)
  if (params.q) search.set('q', params.q)
  search.set('page', String(params.page ?? 1))
  search.set('perPage', String(params.perPage ?? 30))

  return request<CorrectionListResponse>(
    `/corrections?${search.toString()}`,
  )
}

export function getCorrection(uuid: string) {
  return request<CorrectionRow>(`/corrections/${uuid}`)
}

export function approveCorrection(uuid: string, decisionNote?: string) {
  return request<{ ok: boolean }>(`/corrections/${uuid}/approve`, {
    method: 'POST',
    body: JSON.stringify({ decisionNote: decisionNote || null }),
  })
}

export function rejectCorrection(uuid: string, decisionNote?: string) {
  return request<{ ok: boolean }>(`/corrections/${uuid}/reject`, {
    method: 'POST',
    body: JSON.stringify({ decisionNote: decisionNote || null }),
  })
}

export function createCorrectionRequest(
  lessonUuid: string,
  input: {
    reason: string
    proposed: Omit<LessonFormInput, 'classUuid' | 'date'>
  },
) {
  return request<{ correctionUuid: string }>(
    `/lessons/${lessonUuid}/corrections`,
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
  )
}
