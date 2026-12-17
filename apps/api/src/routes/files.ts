import { Hono } from 'hono'
import { errorResponse } from '../lib/errors'
import { ok } from '../lib/response'
import { requireRoles } from '../middleware/auth'
import { findInternalUserId } from '../services/auth'
import { getFile, uploadFile } from '../services/files'
import type { AppEnv } from '../types'

const errorMessages: Record<string, string> = {
  INVALID_PURPOSE: 'Tujuan fail tidak sah.',
  EMPTY_FILE: 'Fail kosong.',
  FILE_TOO_LARGE: 'Saiz fail melebihi 5MB.',
  INVALID_FILE_TYPE: 'Hanya JPEG, PNG, WebP atau PDF dibenarkan.',
  NOT_FOUND: 'Fail tidak ditemui.',
}

export const fileRoutes = new Hono<AppEnv>()

fileRoutes.use('/files', requireRoles('operations_admin'))
fileRoutes.use('/files/*', requireRoles('operations_admin'))

fileRoutes.post('/files', async (c) => {
  const form = await c.req.parseBody().catch(() => null)
  if (!form) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Muat naik fail tidak sah.',
    )
  }

  const uploaded = form.file
  if (!(uploaded instanceof File)) {
    return errorResponse(
      c,
      422,
      'VALIDATION_FAILED',
      'errors.validation',
      'Fail diperlukan.',
    )
  }

  const purpose =
    typeof form.purpose === 'string' ? form.purpose : 'payment_proof'
  const session = c.get('session')!
  const actorId = (await findInternalUserId(c.env, session.user.id)) ?? null
  const result = await uploadFile(c.env, uploaded, purpose, actorId)

  if ('error' in result) {
    const code = result.error ?? 'INVALID_FILE_TYPE'
    return errorResponse(
      c,
      code === 'FILE_TOO_LARGE' ? 413 : 422,
      code,
      'files.uploadFailed',
      errorMessages[code] ?? 'Fail tidak dapat dimuat naik.',
    )
  }

  return ok(c, result, 201)
})

fileRoutes.get('/files/:uuid', async (c) => {
  const result = await getFile(c.env, c.req.param('uuid'))

  if ('error' in result) {
    return errorResponse(
      c,
      404,
      'NOT_FOUND',
      'files.notFound',
      errorMessages.NOT_FOUND ?? 'Fail tidak ditemui.',
    )
  }

  const { file, object } = result
  return c.body(object.body, 200, {
    'Content-Type': file.mimeType,
    'Content-Disposition': `inline; filename="${file.objectKey.split('/').pop() ?? 'file'}"`,
    'Cache-Control': 'private, max-age=60',
  })
})
