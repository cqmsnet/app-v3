import { request } from './api'

export interface ReceiptRow {
  id: number
  uuid: string
  receiptNumber: string
  paymentUuid: string
  invoiceUuid: string
  studentUuid: string
  studentName: string
  amountSen: number
  periodMonth: string
  issuedAt: string
  voidedAt: string | null
}

export interface ReceiptListResponse {
  items: ReceiptRow[]
  pagination: {
    page: number
    perPage: number
    total: number
    totalPages: number
  }
}

export interface ReceiptDetail {
  id: number
  uuid: string
  receiptNumber: string
  amountSen: number
  periodMonth: string
  issuedAt: string
  voidedAt: string | null
  paymentUuid: string
  paymentMethod: string
  paymentStatus: string
  invoiceUuid: string
  invoiceStatus: string
  studentUuid: string
  studentName: string
}

export function listReceipts(params: {
  periodMonth?: string
  studentUuid?: string
  invoiceUuid?: string
  q?: string
  page?: number
  perPage?: number
}) {
  const search = new URLSearchParams()
  if (params.periodMonth) search.set('periodMonth', params.periodMonth)
  if (params.studentUuid) search.set('studentUuid', params.studentUuid)
  if (params.invoiceUuid) search.set('invoiceUuid', params.invoiceUuid)
  if (params.q) search.set('q', params.q)
  search.set('page', String(params.page ?? 1))
  search.set('perPage', String(params.perPage ?? 30))

  return request<ReceiptListResponse>(`/receipts?${search.toString()}`)
}

export function getReceipt(uuid: string) {
  return request<ReceiptDetail>(`/receipts/${uuid}`)
}

export function voidReceipt(uuid: string) {
  return request<{ ok: boolean }>(`/receipts/${uuid}/void`, {
    method: 'POST',
    body: JSON.stringify({}),
  })
}
