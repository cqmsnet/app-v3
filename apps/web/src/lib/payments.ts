import { request } from './api'

export type PaymentMethod =
  | 'bayarcash'
  | 'billplz'
  | 'bank_transfer'
  | 'cash'
  | 'manual'

const paymentMethodLabels: Record<string, string> = {
  bayarcash: 'BayarCash (FPX)',
  billplz: 'Billplz',
  bank_transfer: 'Bank transfer',
  cash: 'Cash',
  manual: 'Manual',
}

export function paymentMethodLabel(method: string) {
  return paymentMethodLabels[method] ?? method
}
export type PaymentStatus = 'pending' | 'succeeded' | 'failed' | 'refunded'

export interface PaymentRow {
  id: number
  uuid: string
  studentUuid: string
  studentName: string
  invoiceUuid: string | null
  invoicePeriodMonth: string | null
  amountSen: number
  method: PaymentMethod
  vendor: string | null
  vendorReference: string | null
  vendorUrl: string | null
  status: PaymentStatus
  proofFileUuid: string | null
  receiptUuid: string | null
  periodMonth: string
  paidAt: string | null
  createdAt: string
}

export interface PaymentListResponse {
  items: PaymentRow[]
  pagination: {
    page: number
    perPage: number
    total: number
    totalPages: number
  }
}

export interface PaymentReconciliation {
  periodMonth: string
  invoicedSen: number
  paidSen: number
  outstandingSen: number
  invoiceCounts: {
    unpaid: number
    partial: number
    paid: number
    void: number
  }
  paymentCounts: {
    pending: number
    failed: number
  }
  paymentAmounts: {
    pendingSen: number
    failedSen: number
  }
  collectionsByMethod: Array<{
    method: string
    count: number
    amountSen: number
  }>
  exceptions: Array<{
    uuid: string
    studentName: string
    invoiceUuid: string | null
    method: string
    status: string
    amountSen: number
    vendorReference: string | null
    createdAt: string
  }>
}

export interface FinanceReport {
  periodMonth: string
  invoices: {
    issued: number
    unpaid: number
    partial: number
    paid: number
    void: number
    amountSen: number
  }
  collections: Array<{
    method: string
    count: number
    amountSen: number
  }>
  collectedSen: number
  outstandingSen: number
  receipts: {
    count: number
    amountSen: number
  }
  payouts: {
    draft: number
    submitted: number
    approved: number
    paid: number
    void: number
    paidSen: number
    pendingSen: number
  }
  credits: {
    granted: number
    used: number
    burned: number
    carryForward: number
    manualAdjustment: number
  }
}

export function listPayments(params: {
  periodMonth?: string
  status?: string
  method?: string
  invoiceUuid?: string
  studentUuid?: string
  q?: string
  page?: number
  perPage?: number
}) {
  const search = new URLSearchParams()
  if (params.periodMonth) search.set('periodMonth', params.periodMonth)
  if (params.status) search.set('status', params.status)
  if (params.method) search.set('method', params.method)
  if (params.invoiceUuid) search.set('invoiceUuid', params.invoiceUuid)
  if (params.studentUuid) search.set('studentUuid', params.studentUuid)
  if (params.q) search.set('q', params.q)
  search.set('page', String(params.page ?? 1))
  search.set('perPage', String(params.perPage ?? 30))

  return request<PaymentListResponse>(`/payments?${search.toString()}`)
}

export function getPayment(uuid: string) {
  return request<PaymentRow>(`/payments/${uuid}`)
}

export function createManualPayment(input: {
  invoiceUuid: string
  amountSen: number
  method: 'cash' | 'bank_transfer' | 'manual'
  paidAt?: string | null
  vendorReference?: string | null
  proofFileUuid?: string | null
}) {
  return request<{
    paymentUuid: string
    invoiceStatus: string
    receiptUuid: string | null
  }>('/payments', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function getPaymentLink(invoiceUuid: string) {
  return request<{ token: string; url: string }>(
    `/invoices/${invoiceUuid}/payment-link`,
  )
}

export function getPaymentReconciliation(periodMonth: string) {
  return request<PaymentReconciliation>(
    `/payments/reconciliation?periodMonth=${periodMonth}`,
  )
}

export function getFinanceReport(periodMonth: string) {
  return request<FinanceReport>(
    `/reports/finance?periodMonth=${periodMonth}`,
  )
}

export function updatePaymentDate(uuid: string, paidAt: string) {
  return request<{ ok: boolean; paidAt: string }>(`/payments/${uuid}`, {
    method: 'PATCH',
    body: JSON.stringify({ paidAt }),
  })
}

export function formatSen(sen: number) {
  return `RM ${(sen / 100).toLocaleString('en-MY', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}
