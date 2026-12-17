import { Hono } from 'hono'
import { z } from 'zod'
import { errorResponse } from '../lib/errors'
import { ok } from '../lib/response'
import { requireRoles } from '../middleware/auth'
import {
  createPackage,
  getPackage,
  listPackages,
  PACKAGE_MODES,
  PACKAGE_STATUSES,
  updatePackage,
} from '../services/packages'
import type { AppEnv } from '../types'

const listQuerySchema = z.object({
  q: z.string().optional(),
  mode: z.enum(PACKAGE_MODES).optional(),
  status: z.enum(PACKAGE_STATUSES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  perPage: z.coerce.number().int().min(1).max(100).default(30),
})

const packageSchema = z.object({
  code: z.string().trim().min(1).max(40),
  name: z.string().trim().min(1).max(160),
  mode: z.enum(PACKAGE_MODES),
  priceSen: z.number().int().min(0),
  credit: z.number().int().min(0),
  creditHour: z.number().min(0),
  firstMonthOnly: z.boolean().optional(),
  isDefault: z.boolean().optional(),
  status: z.enum(PACKAGE_STATUSES).optional(),
  sort: z.number().int().optional(),
})

const updateSchema = packageSchema.omit({ code: true }).partial()

export const packageRoutes = new Hono<AppEnv>()

packageRoutes.use('/packages', requireRoles('operations_admin'))
packageRoutes.use('/packages/*', requireRoles('operations_admin'))

packageRoutes.get('/packages', async (c) => {
  const parsed = listQuerySchema.safeParse(c.req.query())

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Penapis pakej tidak sah.',
    )
  }

  return ok(c, await listPackages(c.env, parsed.data))
})

packageRoutes.get('/packages/:code', async (c) => {
  const row = await getPackage(c.env, c.req.param('code'))

  if (!row) {
    return errorResponse(
      c,
      404,
      'NOT_FOUND',
      'packages.notFound',
      'Pakej tidak ditemui.',
    )
  }

  return ok(c, row)
})

packageRoutes.post('/packages', async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = packageSchema.safeParse(body)

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Maklumat pakej tidak lengkap atau tidak sah.',
    )
  }

  const result = await createPackage(c.env, parsed.data)

  if ('error' in result) {
    return errorResponse(
      c,
      409,
      'CODE_EXISTS',
      'packages.createFailed',
      'Kod pakej sudah digunakan.',
    )
  }

  return ok(c, result, 201)
})

packageRoutes.patch('/packages/:code', async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = updateSchema.safeParse(body)

  if (!parsed.success) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Maklumat pakej tidak sah.',
    )
  }

  const result = await updatePackage(c.env, c.req.param('code'), parsed.data)

  if ('error' in result) {
    return errorResponse(
      c,
      404,
      'NOT_FOUND',
      'packages.updateFailed',
      'Pakej tidak ditemui.',
    )
  }

  return ok(c, result)
})
