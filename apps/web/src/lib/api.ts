const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api/v1'

export interface HealthResponse {
  status: string
  service: string
  version: string
  environment: string
  database: string
  time: string
}

export interface SessionUser {
  id: string
  name: string
  email: string | null
  phone: string
  locale: string
}

import { getViewMode } from './viewMode'

export interface SessionData {
  user: SessionUser
  roles: string[]
  roleLabel: string
  teacherUuid?: string | null
  viewMode?: 'supervisor' | 'teacher'
  expiresAt?: string
}

interface ApiEnvelope<T> {
  data: T
  meta: {
    requestId: string
  }
}

interface ApiErrorEnvelope {
  error: {
    code: string
    messageKey: string
    message: string
    fields?: Record<string, string>
  }
  meta: {
    requestId: string
  }
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-CQMS-View-Mode': getViewMode(),
        ...init?.headers,
      },
    })
  } catch {
    throw new ApiError(
      0,
      'API_UNREACHABLE',
      'API tidak dapat dihubungi. Pastikan Worker API sedang berjalan.',
    )
  }

  const payload = (await response.json().catch(() => null)) as
    | ApiEnvelope<T>
    | ApiErrorEnvelope
    | null

  if (!response.ok) {
    if (!payload || !('error' in payload)) {
      throw new ApiError(
        response.status,
        'API_UNAVAILABLE',
        'API tidak dapat dihubungi. Pastikan Worker API sedang berjalan.',
      )
    }

    throw new ApiError(
      response.status,
      payload.error.code,
      payload.error.message,
    )
  }

  if (!payload || !('data' in payload)) {
    throw new ApiError(500, 'INVALID_RESPONSE', 'Respons API tidak sah.')
  }

  return payload.data
}

export function getHealth(): Promise<HealthResponse> {
  return request<HealthResponse>('/health')
}

export function login(email: string, password: string): Promise<SessionData> {
  return request<SessionData>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
}

export function getSession(): Promise<SessionData> {
  return request<SessionData>('/session')
}

export function logout(): Promise<{ loggedOut: boolean }> {
  return request<{ loggedOut: boolean }>('/auth/logout', {
    method: 'POST',
  })
}

export function acceptInvite(token: string, password: string) {
  return request<{ email: string | null; name: string }>(
    '/auth/accept-invite',
    {
      method: 'POST',
      body: JSON.stringify({ token, password }),
    },
  )
}
