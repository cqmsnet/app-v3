import { eq } from 'drizzle-orm'
import { createDb, files } from '@cqms/db'
import type { Env } from '../types'
import { modelUuid } from '@cqms/shared'

const MAX_FILE_BYTES = 5 * 1024 * 1024
const ALLOWED_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
])
const ALLOWED_PURPOSES = new Set([
  'payment_proof',
  'payout_proof',
  'profile_image',
])

function bucketName(env: Env) {
  if (env.ENVIRONMENT === 'development') return 'cqms-dev-files'
  if (env.ENVIRONMENT === 'staging') return 'cqms-staging-files'
  return 'cqms-v3-live-files'
}

function extensionFor(name: string, mimeType: string) {
  const fromName = name.split('.').pop()?.toLowerCase()
  if (fromName && /^[a-z0-9]{2,5}$/.test(fromName)) return fromName
  if (mimeType === 'application/pdf') return 'pdf'
  if (mimeType === 'image/png') return 'png'
  if (mimeType === 'image/webp') return 'webp'
  return 'jpg'
}

async function checksumHex(buffer: ArrayBuffer) {
  const digest = await crypto.subtle.digest('SHA-256', buffer)
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('')
}

export async function uploadFile(
  env: Env,
  file: File,
  purpose: string,
  actorId: number | null,
) {
  if (!ALLOWED_PURPOSES.has(purpose)) {
    return { error: 'INVALID_PURPOSE' as const }
  }
  if (file.size <= 0) return { error: 'EMPTY_FILE' as const }
  if (file.size > MAX_FILE_BYTES) return { error: 'FILE_TOO_LARGE' as const }
  if (!ALLOWED_MIME.has(file.type)) {
    return { error: 'INVALID_FILE_TYPE' as const }
  }

  const db = createDb(env.DB)
  const uuid = modelUuid('files')
  const now = new Date()
  const month = now.toISOString().slice(0, 7)
  const extension = extensionFor(file.name, file.type)
  const objectKey = `${purpose}/${month}/${uuid}.${extension}`
  const buffer = await file.arrayBuffer()

  await env.FILES.put(objectKey, buffer, {
    httpMetadata: {
      contentType: file.type,
      contentDisposition: `inline; filename="${file.name.replaceAll('"', '')}"`,
    },
  })

  await db.insert(files).values({
    uuid,
    bucket: bucketName(env),
    objectKey,
    mimeType: file.type,
    sizeBytes: file.size,
    checksum: await checksumHex(buffer),
    purpose,
    uploadedBy: actorId,
    createdAt: now.toISOString(),
  })

  return {
    fileUuid: uuid,
    mimeType: file.type,
    sizeBytes: file.size,
    purpose,
  }
}

export async function getFile(env: Env, uuid: string) {
  const db = createDb(env.DB)
  const row = await db
    .select()
    .from(files)
    .where(eq(files.uuid, uuid))
    .get()

  if (!row || row.deletedAt) return { error: 'NOT_FOUND' as const }

  const object = await env.FILES.get(row.objectKey)
  if (!object) return { error: 'NOT_FOUND' as const }

  return { file: row, object }
}
