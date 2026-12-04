import { request } from './api'

export type PackageMode = 'kbo' | 'kbi' | 'kbb'
export type PackageStatus = 'active' | 'inactive' | 'archived'

export interface PackageRow {
  id: number
  code: string
  name: string
  mode: PackageMode
  priceSen: number
  credit: number
  creditHour: number
  firstMonthOnly: boolean
  isDefault: boolean
  status: PackageStatus
  sort: number
  legacyId: number | null
  createdAt: string
  updatedAt: string
}

export interface PackageListResponse {
  items: PackageRow[]
  pagination: {
    page: number
    perPage: number
    total: number
    totalPages: number
  }
}

export interface PackageInput {
  code: string
  name: string
  mode: PackageMode
  priceSen: number
  credit: number
  creditHour: number
  firstMonthOnly?: boolean
  isDefault?: boolean
  status?: PackageStatus
  sort?: number
}

export function listPackages(params: {
  q?: string
  mode?: string
  status?: string
  page?: number
  perPage?: number
}) {
  const search = new URLSearchParams()
  if (params.q) search.set('q', params.q)
  if (params.mode) search.set('mode', params.mode)
  if (params.status) search.set('status', params.status)
  search.set('page', String(params.page ?? 1))
  search.set('perPage', String(params.perPage ?? 30))

  return request<PackageListResponse>(`/packages?${search.toString()}`)
}

export function getPackage(code: string) {
  return request<PackageRow>(`/packages/${encodeURIComponent(code)}`)
}

export function createPackage(input: PackageInput) {
  return request<{ code: string }>('/packages', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function updatePackage(
  code: string,
  input: Partial<Omit<PackageInput, 'code'>>,
) {
  return request<{ ok: boolean }>(`/packages/${encodeURIComponent(code)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
}

export function formatSen(sen: number) {
  return `RM ${(sen / 100).toLocaleString('en-MY', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}
