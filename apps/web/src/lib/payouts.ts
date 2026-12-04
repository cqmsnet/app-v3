import { request } from './api'

export type PayoutStatus = 'draft' | 'submitted' | 'approved' | 'paid' | 'void'

export interface PayoutItemRow {
  id: number
  payoutId: number
  label: string
  amountSen: number
  note: string | null
  createdAt: string
}

export interface PayoutProofRow {
  id: number
  fileUuid: string
  mimeType: string
  sizeBytes: number
  createdAt: string
}

export interface PayoutRow {
  id: number
  uuid: string
  teacherUuid: string
  teacherCode: string
  teacherName: string
  periodMonth: string
  amountSen: number
  status: PayoutStatus
  remarks: string | null
  approvedAt: string | null
  paidAt: string | null
  paymentReference: string | null
  createdAt: string
  proofCount: number
  itemCount: number
}

export interface PayoutDetail {
  id: number
  uuid: string
  teacherUuid: string
  teacherCode: string
  teacherName: string
  periodMonth: string
  amountSen: number
  status: PayoutStatus
  remarks: string | null
  approvedBy: number | null
  approvedAt: string | null
  paidAt: string | null
  paymentReference: string | null
  createdAt: string
  updatedAt: string
  voidedAt: string | null
  voidReason: string | null
  items: PayoutItemRow[]
  proofs: PayoutProofRow[]
}

export interface PayoutItemInput {
  label: string
  amountSen: number
  note?: string | null
}

export interface PayoutListResponse {
  items: PayoutRow[]
  pagination: {
    page: number
    perPage: number
    total: number
    totalPages: number
  }
}

export interface PayoutReport {
  periodMonth: string
  statusCounts: Record<PayoutStatus, number>
  statusAmounts: Record<PayoutStatus, number>
  byTeacher: Array<{
    teacherUuid: string
    teacherCode: string
    teacherName: string
    amountSen: number
    payoutCount: number
    proofCount: number
    lessonCount: number
    lessonCredit: number
  }>
  pending: Array<{
    uuid: string
    teacherCode: string
    teacherName: string
    amountSen: number
    periodMonth: string
    createdAt: string
  }>
}

export interface MyPayoutsResponse {
  teacher: {
    id: number
    uuid: string
    code: string
  }
  items: Array<{
    uuid: string
    periodMonth: string
    amountSen: number
    status: PayoutStatus
    paidAt: string | null
    paymentReference: string | null
    remarks: string | null
  }>
}

export function listPayouts(params: {
  q?: string
  teacherUuid?: string
  status?: string
  periodMonth?: string
  page?: number
  perPage?: number
}) {
  const search = new URLSearchParams()
  if (params.q) search.set('q', params.q)
  if (params.teacherUuid) search.set('teacherUuid', params.teacherUuid)
  if (params.status) search.set('status', params.status)
  if (params.periodMonth) search.set('periodMonth', params.periodMonth)
  search.set('page', String(params.page ?? 1))
  search.set('perPage', String(params.perPage ?? 30))

  return request<PayoutListResponse>(`/payouts?${search.toString()}`)
}

export function getPayout(uuid: string) {
  return request<PayoutDetail>(`/payouts/${uuid}`)
}

export function createPayout(input: {
  teacherUuid: string
  periodMonth: string
  amountSen: number
  remarks?: string | null
  items?: PayoutItemInput[]
}) {
  return request<{ payoutUuid: string }>('/payouts', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function updatePayout(
  uuid: string,
  input: {
    amountSen?: number
    remarks?: string | null
    items?: PayoutItemInput[]
  },
) {
  return request<{ ok: boolean }>(`/payouts/${uuid}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
}

export function submitPayout(uuid: string) {
  return request<{ ok: boolean }>(`/payouts/${uuid}/submit`, {
    method: 'POST',
    body: JSON.stringify({}),
  })
}

export function approvePayout(uuid: string) {
  return request<{ ok: boolean }>(`/payouts/${uuid}/approve`, {
    method: 'POST',
    body: JSON.stringify({}),
  })
}

export function markPayoutPaid(
  uuid: string,
  input: { paidAt: string; paymentReference?: string | null },
) {
  return request<{ ok: boolean }>(`/payouts/${uuid}/pay`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function voidPayout(uuid: string, reason: string) {
  return request<{ ok: boolean }>(`/payouts/${uuid}/void`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  })
}

export function addPayoutProof(uuid: string, fileUuid: string) {
  return request<{ ok: boolean }>(`/payouts/${uuid}/proofs`, {
    method: 'POST',
    body: JSON.stringify({ fileUuid }),
  })
}

export function getPayoutReport(periodMonth: string) {
  return request<PayoutReport>(`/payouts/reports?periodMonth=${periodMonth}`)
}

export function getMyPayouts() {
  return request<MyPayoutsResponse>('/me/payouts')
}
