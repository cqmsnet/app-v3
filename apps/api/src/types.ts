export interface Env {
  DB: D1Database
  SESSIONS: KVNamespace
  FILES: R2Bucket
  JOBS: Queue
  ENVIRONMENT: string
  APP_ORIGIN: string
  SESSION_SECRET?: string
  BAYARCASH_TOKEN?: string
  BAYARCASH_PORTAL_KEY?: string
  BAYARCASH_SECRET_KEY?: string
  BAYARCASH_BASE_URL?: string
  PAYMENT_LINK_SECRET?: string
  WHATSAPP_PROVIDER?: string
  WHATSAPP_API_URL?: string
  WHATSAPP_ACCESS_TOKEN?: string
  WHATSAPP_PHONE_NUMBER_ID?: string
  WHATSAPP_VERIFY_TOKEN?: string
  WHATSAPP_APP_SECRET?: string
}

import type { SessionData } from './services/auth'

export type ViewMode = 'supervisor' | 'teacher'

export type AppEnv = {
  Bindings: Env
  Variables: {
    requestId: string
    session?: SessionData
    viewMode?: ViewMode
  }
}
