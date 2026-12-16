import { request } from './api'

export type InvoiceStatus =
  | 'unpaid'
  | 'partial'
  | 'paid'
  | 'void'
  | 'carried_forward'

export function invoiceStatusLabel(status: string) {
  if (status === 'partial') return 'partially-paid'
  if (status === 'carried_forward') return 'carried forward'
  return status
}

export interface InvoiceRow {
  id: number
  uuid: string
  studentUuid: string
  studentName: string
  periodMonth: string
  packageCode: string
  amountSen: number
  carryforwardCredit: number
  status: InvoiceStatus
  issuedAt: string
  dueDate: string | null
  paidSen: number
  outstandingSen: number
}

export interface InvoiceListResponse {
  items: InvoiceRow[]
  studentName?: string | null
  summary: {
    total: number
    unpaid: number
    partial: number
    paid: number
    void: number
    totalAmountSen: number
    paidSen: number
    outstandingSen: number
  }
  pagination: {
    page: number
    perPage: number
    total: number
    totalPages: number
  }
}

export interface InvoiceDetail extends InvoiceRow {
  studentPhone: string
  packageId: number
  packageName: string | null
  voidedAt: string | null
  voidReason: string | null
  lines: Array<{
    id: number
    invoiceId: number
    type: string
    description: string
    amountSen: number
    quantity: number
    metadata: string | null
    createdAt: string
  }>
  payments: Array<{
    id: number
    uuid: string
    amountSen: number
    method: string
    vendor: string | null
    vendorReference: string | null
    vendorUrl: string | null
    status: string
    proofFileUuid: string | null
    proofObjectKey: string | null
    receiptUuid: string | null
    receiptNumber: string | null
    paidAt: string | null
    createdAt: string
  }>
}

export function listInvoices(params: {
  periodMonth?: string
  status?: string
  studentUuid?: string
  q?: string
  page?: number
  perPage?: number
}) {
  const search = new URLSearchParams()
  if (params.periodMonth) search.set('periodMonth', params.periodMonth)
  if (params.status) search.set('status', params.status)
  if (params.studentUuid) search.set('studentUuid', params.studentUuid)
  if (params.q) search.set('q', params.q)
  search.set('page', String(params.page ?? 1))
  search.set('perPage', String(params.perPage ?? 30))

  return request<InvoiceListResponse>(`/invoices?${search.toString()}`)
}

export function getInvoice(uuid: string) {
  return request<InvoiceDetail>(`/invoices/${uuid}`)
}

export function generateInvoices(input: {
  periodMonth: string
  studentUuids?: string[]
}) {
  return request<{
    periodMonth: string
    totalStudents: number
    generated: number
    skippedExisting: number
    skippedNoPackage: number
    totalAmountSen: number
    totalCarryforwardCredit: number
  }>('/invoices/generate', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function changeInvoicePackage(uuid: string, packageCode: string) {
  return request<{
    ok: boolean
    packageCode: string
    packageName: string
    amountSen: number
    status: string
  }>(`/invoices/${uuid}/package`, {
    method: 'PATCH',
    body: JSON.stringify({ packageCode }),
  })
}

export function voidInvoice(uuid: string, reason: string) {
  return request<{ ok: boolean }>(`/invoices/${uuid}/void`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  })
}

export function formatSen(sen: number) {
  return `RM ${(sen / 100).toLocaleString('en-MY', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}
