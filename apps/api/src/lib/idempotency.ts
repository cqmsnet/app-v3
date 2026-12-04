import { createDb, idempotencyKeys } from '@cqms/db'
import { eq } from 'drizzle-orm'
import type { Env } from '../types'

export interface IdempotentResponse {
  key: string
  scope: string
  requestHash: string
  responseJson: string
  expiresAt: string
}

export async function findIdempotentResponse(env: Env, key: string) {
  const db = createDb(env.DB)

  return db
    .select()
    .from(idempotencyKeys)
    .where(eq(idempotencyKeys.key, key))
    .get()
}

export async function saveIdempotentResponse(
  env: Env,
  response: IdempotentResponse,
) {
  const db = createDb(env.DB)

  await db.insert(idempotencyKeys).values({
    ...response,
    createdAt: new Date().toISOString(),
  })
}
