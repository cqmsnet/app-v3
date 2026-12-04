import type { Context } from 'hono'
import type { AppEnv } from '../types'

export function ok<T>(c: Context<AppEnv>, data: T, status: 200 | 201 = 200) {
  return c.json(
    {
      data,
      meta: {
        requestId: c.get('requestId'),
      },
    },
    status,
  )
}
