export * from './uuid'

export const APP = {
  name: 'CQMS',
  fullName: 'Class Quality Management System',
  domain: 'app.celikquran.com',
  legacyDomain: 'cqms.net',
  defaultMessageLocale: 'ms',
} as const

export const LOCALES = ['ms', 'en'] as const
export type Locale = (typeof LOCALES)[number]

export const CLIENT_TYPES = ['web', 'ios', 'android', 'api'] as const
export type ClientType = (typeof CLIENT_TYPES)[number]

export const SCOPES = ['all', 'assigned', 'own', 'none'] as const
export type Scope = (typeof SCOPES)[number]

export const ROLE_TEMPLATES = [
  'super_admin',
  'operations_admin',
  'finance',
  'teacher',
  'student',
  'support',
  'auditor',
] as const
export type RoleTemplate = (typeof ROLE_TEMPLATES)[number]

/**
 * Stable capability codes. Keep this list in sync with docs/04-access-control.md.
 */
export const PERMISSIONS = [
  'students.view',
  'students.create',
  'students.edit',
  'students.delete',
  'teachers.view',
  'teachers.manage',
  'classes.view',
  'classes.manage',
  'schedules.view',
  'schedules.manage',
  'lessons.view',
  'lessons.score',
  'lessons.correct',
  'lessons.correct.approve',
  'packages.view',
  'packages.manage',
  'credits.view',
  'credits.adjust',
  'invoices.view',
  'invoices.create',
  'invoices.edit',
  'payments.view',
  'payments.record',
  'payments.reconcile',
  'payouts.view',
  'payouts.manage',
  'payouts.approve',
  'whatsapp.view',
  'whatsapp.send',
  'reports.view',
  'reports.finance',
  'tickets.view',
  'tickets.manage',
  'users.view',
  'users.manage',
  'access.manage',
  'settings.view',
  'settings.manage',
  'archives.view',
  'archives.browse',
  'archives.restore',
  'audit.view',
] as const
export type Permission = (typeof PERMISSIONS)[number]

export const HTTP_STATUS = {
  ok: 200,
  created: 201,
  noContent: 204,
  badRequest: 400,
  unauthorized: 401,
  forbidden: 403,
  notFound: 404,
  conflict: 409,
  unprocessable: 422,
  tooManyRequests: 429,
  internal: 500,
} as const
