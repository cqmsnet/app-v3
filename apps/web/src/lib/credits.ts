import { request } from './api'

export type CreditReason =
  | 'monthly_grant'
  | 'lesson_attended'
  | 'carry_forward'
  | 'manual_adjustment'
  | 'burn'
  | 'migration_opening'
  | 'reversal'

export interface CreditLedgerRow {
  id: number
  studentUuid: string
  studentName: string
  delta: number
  reason: CreditReason
  refType: string | null
  refId: string | null
  periodMonth: string
  note: string | null
  idempotencyKey: string
  createdAt: string
}

export interface CreditLedgerResponse {
  items: CreditLedgerRow[]
  balance: number | null
  pagination: {
    page: number
    perPage: number
    total: number
    totalPages: number
  }
}

export interface CreditAccount {
  student: {
    id: number
    uuid: string
    name: string
    status: string
    mode: string
    currentPackageId: number | null
    defaultPackageId: number | null
  }
  balance: number
  byReason: Array<{ reason: CreditReason; count: number; delta: number }>
  recent: Array<{
    id: number
    studentId: number
    delta: number
    reason: CreditReason
    refType: string | null
    refId: string | null
    periodMonth: string
    note: string | null
    idempotencyKey: string
    createdBy: number | null
    createdAt: string
  }>
}

export interface CreditReconciliation {
  periodMonth: string
  balance: number
  byReason: Array<{ reason: CreditReason; count: number; delta: number }>
  monthlyGrant: number
  lessonCredit: number
  carryForward: number
  manualAdjustment: number
  burn: number
  reversal: number
  migrationOpening: number
  lessonCreditExpected: number
  lessonCreditLedger: number
  difference: number
}

export function listCreditLedger(params: {
  studentUuid?: string
  month?: string
  reason?: string
  q?: string
  page?: number
  perPage?: number
}) {
  const search = new URLSearchParams()
  if (params.studentUuid) search.set('studentUuid', params.studentUuid)
  if (params.month) search.set('month', params.month)
  if (params.reason) search.set('reason', params.reason)
  if (params.q) search.set('q', params.q)
  search.set('page', String(params.page ?? 1))
  search.set('perPage', String(params.perPage ?? 30))

  return request<CreditLedgerResponse>(`/credits/ledger?${search.toString()}`)
}

export function getCreditAccount(studentUuid: string) {
  return request<CreditAccount>(`/credits/account/${studentUuid}`)
}

export function createAdjustment(input: {
  studentUuid: string
  delta: number
  periodMonth: string
  note: string
  refId?: string | null
}) {
  return request<{ entryId: number; created: boolean }>(
    '/credits/adjustments',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
  )
}

export function burnCredit(input: {
  studentUuid: string
  amount: number
  periodMonth: string
  note: string
}) {
  return request<{ entryId: number; created: boolean }>('/credits/burn', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function reverseCredit(input: { entryId: number; note: string }) {
  return request<{ entryId: number; created: boolean }>(
    '/credits/reversals',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
  )
}

export function runMonthlyGrant(input: {
  periodMonth: string
  studentUuids?: string[]
}) {
  return request<{
    periodMonth: string
    totalStudents: number
    granted: number
    skippedExisting: number
    skippedNoPackage: number
    skippedZero: number
  }>('/credits/grants', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function runCarryForward(input: {
  fromMonth: string
  toMonth: string
  studentUuids?: string[]
}) {
  return request<{
    fromMonth: string
    toMonth: string
    totalStudents: number
    carried: number
    skippedExisting: number
    skippedZero: number
  }>('/credits/carry-forward', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function getCreditReconciliation(periodMonth: string) {
  return request<CreditReconciliation>(
    `/credits/reconciliation?periodMonth=${periodMonth}`,
  )
}
