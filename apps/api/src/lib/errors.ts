import type { Context } from 'hono'
import type { AppEnv } from '../types'

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly messageKey: string,
    message: string,
    readonly fields?: Record<string, string>,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export function errorResponse(
  c: Context<AppEnv>,
  status: number,
  code: string,
  messageKey: string,
  message: string,
  fields?: Record<string, string>,
) {
  return c.json(
    {
      error: {
        code,
        messageKey,
        message,
        ...(fields ? { fields } : {}),
      },
      meta: {
        requestId: c.get('requestId'),
      },
    },
    status as never,
  )
}
