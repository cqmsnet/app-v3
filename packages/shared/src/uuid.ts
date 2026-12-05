/**
 * Model UUID convention:
 *   {3-character model prefix}-{UUIDv7}
 *
 * Existing rows keep their legacy UUIDs. New rows should use `modelUuid()`.
 */
export const MODEL_PREFIXES = {
  application: 'app',
  users: 'usr',
  roles: 'rol',
  permissions: 'prm',
  role_permissions: 'rlp',
  user_roles: 'uro',
  user_permissions: 'upm',
  auth_sessions: 'ses',
  user_invites: 'uiv',
  audit_log: 'aud',
  idempotency_keys: 'idk',
  settings: 'cfg',
  files: 'fil',
  user_profiles: 'upr',
  teachers: 'tch',
  teacher_terms: 'ttr',
  teacher_slots: 'tsl',
  teacher_profiles: 'tpr',
  students: 'stu',
  student_profiles: 'spr',
  student_status_events: 'sse',
  packages: 'pkg',
  student_packages: 'spk',
  modules: 'mod',
  chapter_checklists: 'ccl',
  classes: 'cls',
  class_schedules: 'csc',
  lessons: 'les',
  lesson_corrections: 'lcr',
  class_cancellations: 'cca',
  credit_ledger: 'crl',
  invoices: 'inv',
  invoice_lines: 'ivl',
  payments: 'pay',
  receipts: 'rcp',
  payouts: 'pot',
  payout_items: 'pit',
  payout_proofs: 'ppr',
  notification_templates: 'ntp',
  notifications: 'ntf',
  message_consents: 'mcs',
  broadcasts: 'brd',
  tickets: 'tkt',
  ticket_messages: 'tms',
} as const

export type ModelName = keyof typeof MODEL_PREFIXES
export type ModelPrefix = (typeof MODEL_PREFIXES)[ModelName]

function hex(byte: number) {
  return byte.toString(16).padStart(2, '0')
}

/** Generate an RFC 9562 UUIDv7 string. */
export function uuidv7(timestamp = Date.now()): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  const time = BigInt(timestamp)

  bytes[0] = Number((time >> 40n) & 0xffn)
  bytes[1] = Number((time >> 32n) & 0xffn)
  bytes[2] = Number((time >> 24n) & 0xffn)
  bytes[3] = Number((time >> 16n) & 0xffn)
  bytes[4] = Number((time >> 8n) & 0xffn)
  bytes[5] = Number(time & 0xffn)

  // Version 7 and RFC 4122 variant.
  bytes[6] = (bytes[6]! & 0x0f) | 0x70
  bytes[8] = (bytes[8]! & 0x3f) | 0x80

  const text = Array.from(bytes, hex).join('')
  return [
    text.slice(0, 8),
    text.slice(8, 12),
    text.slice(12, 16),
    text.slice(16, 20),
    text.slice(20),
  ].join('-')
}

export function modelUuid(
  model: ModelName | ModelPrefix,
  timestamp = Date.now(),
): string {
  const prefix =
    model in MODEL_PREFIXES
      ? MODEL_PREFIXES[model as ModelName]
      : (model as ModelPrefix)

  return `${prefix}-${uuidv7(timestamp)}`
}
