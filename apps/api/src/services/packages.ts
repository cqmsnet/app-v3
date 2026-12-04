import { and, asc, eq, like, or, sql } from 'drizzle-orm'
import { createDb, packages } from '@cqms/db'
import type { Env } from '../types'

export const PACKAGE_MODES = ['kbo', 'kbi', 'kbb'] as const
export const PACKAGE_STATUSES = ['active', 'inactive', 'archived'] as const

export type PackageMode = (typeof PACKAGE_MODES)[number]
export type PackageStatus = (typeof PACKAGE_STATUSES)[number]

export interface PackageListFilters {
  q?: string
  mode?: string
  status?: string
  page: number
  perPage: number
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

export async function listPackages(env: Env, filters: PackageListFilters) {
  const db = createDb(env.DB)
  const conditions = []

  if (filters.mode) conditions.push(eq(packages.mode, filters.mode as never))
  if (filters.status) {
    conditions.push(eq(packages.status, filters.status as never))
  }

  if (filters.q?.trim()) {
    const search = `%${filters.q.trim()}%`
    conditions.push(
      or(like(packages.code, search), like(packages.name, search)),
    )
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined
  const offset = (filters.page - 1) * filters.perPage

  const totalRow = await db
    .select({ count: sql<number>`count(*)` })
    .from(packages)
    .where(where)
    .get()

  const rows = await db
    .select()
    .from(packages)
    .where(where)
    .orderBy(asc(packages.sort), asc(packages.name))
    .limit(filters.perPage)
    .offset(offset)
    .all()

  return {
    items: rows,
    pagination: {
      page: filters.page,
      perPage: filters.perPage,
      total: totalRow?.count ?? 0,
      totalPages: Math.max(1, Math.ceil((totalRow?.count ?? 0) / filters.perPage)),
    },
  }
}

export async function getPackage(env: Env, code: string) {
  const db = createDb(env.DB)
  return db.select().from(packages).where(eq(packages.code, code)).get()
}

export async function createPackage(env: Env, input: PackageInput) {
  const db = createDb(env.DB)
  const code = input.code.trim()

  if (!code) return { error: 'CODE_REQUIRED' as const }

  const existing = await db
    .select({ id: packages.id })
    .from(packages)
    .where(eq(packages.code, code))
    .get()

  if (existing) return { error: 'CODE_EXISTS' as const }

  const now = new Date().toISOString()

  await db.insert(packages).values({
    code,
    name: input.name,
    mode: input.mode,
    priceSen: input.priceSen,
    credit: input.credit,
    creditHour: input.creditHour,
    firstMonthOnly: input.firstMonthOnly ?? false,
    isDefault: input.isDefault ?? false,
    status: input.status ?? 'active',
    sort: input.sort ?? 0,
    createdAt: now,
    updatedAt: now,
  })

  return { code }
}

export async function updatePackage(
  env: Env,
  code: string,
  input: Partial<Omit<PackageInput, 'code'>>,
) {
  const db = createDb(env.DB)
  const existing = await db
    .select({ id: packages.id })
    .from(packages)
    .where(eq(packages.code, code))
    .get()

  if (!existing) return { error: 'NOT_FOUND' as const }

  await db
    .update(packages)
    .set({
      name: input.name,
      mode: input.mode,
      priceSen: input.priceSen,
      credit: input.credit,
      creditHour: input.creditHour,
      firstMonthOnly: input.firstMonthOnly,
      isDefault: input.isDefault,
      status: input.status,
      sort: input.sort,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(packages.id, existing.id))

  return { ok: true as const }
}
