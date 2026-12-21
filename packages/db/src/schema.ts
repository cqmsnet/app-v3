/**
 * CQMS v3 schema — Drizzle / SQLite / Cloudflare D1.
 *
 * Binding rules:
 * - Money is integer sen.
 * - Time is UTC ISO 8601 text. Display in Asia/Kuala_Lumpur.
 * - Months are YYYY-MM text; dates are YYYY-MM-DD text.
 * - Public URLs use uuid; joins use integer IDs.
 * - Credit is append-only.
 * - Transactional tables carry periodMonth for future archiving.
 * - Raw session and refresh tokens are never stored; only hashes.
 */

import {
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core'

// ═══════════════════════════════════════════════════════════════════════════
// Identity and access
// ═══════════════════════════════════════════════════════════════════════════

export const users = sqliteTable(
  'users',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    uuid: text('uuid').notNull(),
    name: text('name').notNull(),
    phone: text('phone').notNull(),
    email: text('email'),
    passwordHash: text('password_hash'),
    status: text('status', { enum: ['active', 'suspended', 'left'] })
      .notNull()
      .default('active'),
    locale: text('locale', { enum: ['ms', 'en'] }).notNull().default('ms'),
    lastLoginAt: text('last_login_at'),
    legacyId: integer('legacy_id'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  
    data: text('data').notNull().default('{}'),
    deletedAt: text('deleted_at'),
  },
  (t) => [
    uniqueIndex('users_uuid_idx').on(t.uuid),
    index('users_phone_idx').on(t.phone),
    uniqueIndex('users_email_idx').on(t.email),
    uniqueIndex('users_legacy_idx').on(t.legacyId),
    index('users_status_idx').on(t.status),
  ],
)

export const roles = sqliteTable(
  'roles',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    code: text('code').notNull(),
    name: text('name').notNull(),
    description: text('description'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  
    data: text('data').notNull().default('{}'),
    deletedAt: text('deleted_at'),
  },
  (t) => [uniqueIndex('roles_code_idx').on(t.code)],
)

export const permissions = sqliteTable(
  'permissions',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    code: text('code').notNull(),
    area: text('area').notNull(),
    action: text('action').notNull(),
    description: text('description'),
    createdAt: text('created_at').notNull(),
  
    data: text('data').notNull().default('{}'),
    deletedAt: text('deleted_at'),
  },
  (t) => [
    uniqueIndex('permissions_code_idx').on(t.code),
    index('permissions_area_idx').on(t.area),
  ],
)

export const rolePermissions = sqliteTable(
  'role_permissions',
  {
    roleId: integer('role_id')
      .notNull()
      .references(() => roles.id),
    permissionId: integer('permission_id')
      .notNull()
      .references(() => permissions.id),
  
    data: text('data').notNull().default('{}'),
    deletedAt: text('deleted_at'),
  },
  (t) => [
    primaryKey({ columns: [t.roleId, t.permissionId] }),
    index('role_permissions_role_idx').on(t.roleId),
  ],
)

export const userRoles = sqliteTable(
  'user_roles',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id),
    roleId: integer('role_id')
      .notNull()
      .references(() => roles.id),
    grantedBy: integer('granted_by').references(() => users.id),
    grantedAt: text('granted_at').notNull(),
    expiresAt: text('expires_at'),
  
    data: text('data').notNull().default('{}'),
    deletedAt: text('deleted_at'),
  },
  (t) => [
    uniqueIndex('user_roles_unique_idx').on(t.userId, t.roleId),
    index('user_roles_role_idx').on(t.roleId),
  ],
)

export const userPermissions = sqliteTable(
  'user_permissions',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id),
    permissionId: integer('permission_id')
      .notNull()
      .references(() => permissions.id),
    effect: text('effect', { enum: ['grant', 'deny'] }).notNull(),
    scope: text('scope', { enum: ['all', 'assigned', 'own', 'none'] })
      .notNull()
      .default('own'),
    grantedBy: integer('granted_by').references(() => users.id),
    grantedAt: text('granted_at').notNull(),
    expiresAt: text('expires_at'),
    reason: text('reason'),
  
    data: text('data').notNull().default('{}'),
    deletedAt: text('deleted_at'),
  },
  (t) => [
    uniqueIndex('user_permissions_unique_idx').on(
      t.userId,
      t.permissionId,
      t.effect,
    ),
    index('user_permissions_user_idx').on(t.userId),
  ],
)

export const authSessions = sqliteTable(
  'auth_sessions',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id),
    clientType: text('client_type', {
      enum: ['web', 'ios', 'android', 'api'],
    }).notNull(),
    sessionTokenHash: text('session_token_hash').notNull(),
    refreshTokenHash: text('refresh_token_hash'),
    accessExpiresAt: text('access_expires_at').notNull(),
    refreshExpiresAt: text('refresh_expires_at'),
    lastSeenAt: text('last_seen_at'),
    deviceLabel: text('device_label'),
    userAgent: text('user_agent'),
    ipAddress: text('ip_address'),
    revokedAt: text('revoked_at'),
    revokeReason: text('revoke_reason'),
    createdAt: text('created_at').notNull(),
  
    data: text('data').notNull().default('{}'),
    deletedAt: text('deleted_at'),
  },
  (t) => [
    uniqueIndex('auth_sessions_token_idx').on(t.sessionTokenHash),
    index('auth_sessions_user_idx').on(t.userId),
    index('auth_sessions_refresh_idx').on(t.refreshTokenHash),
  ],
)

export const userInvites = sqliteTable(
  'user_invites',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id),
    tokenHash: text('token_hash').notNull(),
    expiresAt: text('expires_at').notNull(),
    usedAt: text('used_at'),
    createdBy: integer('created_by').references(() => users.id),
    createdAt: text('created_at').notNull(),
  
    data: text('data').notNull().default('{}'),
    deletedAt: text('deleted_at'),
  },
  (t) => [
    uniqueIndex('user_invites_token_idx').on(t.tokenHash),
    index('user_invites_user_idx').on(t.userId),
  ],
)

export const auditLog = sqliteTable(
  'audit_log',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    actorUserId: integer('actor_user_id').references(() => users.id),
    onBehalfOfUserId: integer('on_behalf_of_user_id').references(
      () => users.id,
    ),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id'),
    before: text('before'),
    after: text('after'),
    requestId: text('request_id'),
    periodMonth: text('period_month'),
    at: text('at').notNull(),
  
    data: text('data').notNull().default('{}'),
    deletedAt: text('deleted_at'),
  },
  (t) => [
    index('audit_entity_idx').on(t.entityType, t.entityId),
    index('audit_actor_idx').on(t.actorUserId, t.at),
    index('audit_at_idx').on(t.at),
  ],
)

export const idempotencyKeys = sqliteTable(
  'idempotency_keys',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    key: text('key').notNull(),
    scope: text('scope').notNull(),
    requestHash: text('request_hash').notNull(),
    responseJson: text('response_json'),
    expiresAt: text('expires_at').notNull(),
    createdAt: text('created_at').notNull(),
  
    data: text('data').notNull().default('{}'),
    deletedAt: text('deleted_at'),
  },
  (t) => [
    uniqueIndex('idempotency_key_idx').on(t.key),
    index('idempotency_expiry_idx').on(t.expiresAt),
  ],
)

export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: text('updated_at').notNull(),
  data: text('data').notNull().default('{}'),
  deletedAt: text('deleted_at'),
})

// ═══════════════════════════════════════════════════════════════════════════
// Files
// ═══════════════════════════════════════════════════════════════════════════

export const files = sqliteTable(
  'files',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    uuid: text('uuid').notNull(),
    bucket: text('bucket').notNull(),
    objectKey: text('object_key').notNull(),
    mimeType: text('mime_type').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    checksum: text('checksum'),
    purpose: text('purpose').notNull(),
    uploadedBy: integer('uploaded_by').references(() => users.id),
    createdAt: text('created_at').notNull(),
    deletedAt: text('deleted_at'),
  
    data: text('data').notNull().default('{}'),
  },
  (t) => [
    uniqueIndex('files_uuid_idx').on(t.uuid),
    uniqueIndex('files_key_idx').on(t.objectKey),
    index('files_purpose_idx').on(t.purpose),
  ],
)

// ═══════════════════════════════════════════════════════════════════════════
// Teachers, students, classes
// ═══════════════════════════════════════════════════════════════════════════

export const userProfiles = sqliteTable(
  'user_profiles',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id),
    occupation: text('occupation'),
    address: text('address'),
    state: text('state'),
    country: text('country'),
    profileFileId: integer('profile_file_id').references(() => files.id),
    dob: text('dob'),
    gender: text('gender', { enum: ['male', 'female'] }),
    maritalStatus: text('marital_status', {
      enum: ['single', 'married', 'divorced', 'widowed'],
    }),
    emailVerification: text('email_verification'),
    phoneVerification: text('phone_verification'),
    legacyId: integer('legacy_id'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  
    data: text('data').notNull().default('{}'),
    deletedAt: text('deleted_at'),
  },
  (t) => [uniqueIndex('user_profiles_user_idx').on(t.userId)],
)

export const teachers = sqliteTable(
  'teachers',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    uuid: text('uuid').notNull(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id),
    code: text('code').notNull(),
    type: text('type', { enum: ['teacher', 'supervisor'] })
      .notNull()
      .default('teacher'),
    status: text('status', {
      enum: ['active', 'inactive', 'probation', 'terminated'],
    })
      .notNull()
      .default('probation'),
    legacyPayGrade: text('legacy_pay_grade'),
    joinedAt: text('joined_at').notNull(),
    leftAt: text('left_at'),
    legacyId: integer('legacy_id'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  
    data: text('data').notNull().default('{}'),
    deletedAt: text('deleted_at'),
  },
  (t) => [
    uniqueIndex('teachers_uuid_idx').on(t.uuid),
    uniqueIndex('teachers_code_idx').on(t.code),
    uniqueIndex('teachers_legacy_idx').on(t.legacyId),
    index('teachers_status_idx').on(t.status),
  ],
)

export const teacherTerms = sqliteTable(
  'teacher_terms',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    teacherId: integer('teacher_id')
      .notNull()
      .references(() => teachers.id),
    terma: text('terma', {
      enum: ['supervisor', 'probation', 'fulltime', 'parttime'],
    }).notNull(),
    probationMonth: integer('probation_month'),
    startMonth: text('start_month').notNull(),
    note: text('note'),
    createdBy: integer('created_by').references(() => users.id),
    createdAt: text('created_at').notNull(),
  
    data: text('data').notNull().default('{}'),
    deletedAt: text('deleted_at'),
  },
  (t) => [
    uniqueIndex('teacher_terms_unique_idx').on(t.teacherId, t.startMonth),
    index('teacher_terms_teacher_idx').on(t.teacherId),
  ],
)

export const teacherSlots = sqliteTable(
  'teacher_slots',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    teacherId: integer('teacher_id')
      .notNull()
      .references(() => teachers.id),
    day: text('day', {
      enum: [
        'monday',
        'tuesday',
        'wednesday',
        'thursday',
        'friday',
        'saturday',
        'sunday',
      ],
    }).notNull(),
    startTime: text('start_time').notNull(),
    status: text('status', { enum: ['available', 'blocked'] })
      .notNull()
      .default('available'),
    active: integer('active', { mode: 'boolean' }).notNull().default(true),
    createdAt: text('created_at').notNull(),
  
    data: text('data').notNull().default('{}'),
    deletedAt: text('deleted_at'),
  },
  (t) => [
    uniqueIndex('teacher_slots_unique_idx').on(
      t.teacherId,
      t.day,
      t.startTime,
    ),
    index('teacher_slots_lookup_idx').on(t.day, t.startTime, t.status),
  ],
)

export const teacherProfiles = sqliteTable(
  'teacher_profiles',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    teacherId: integer('teacher_id')
      .notNull()
      .references(() => teachers.id),
    bankNo: text('bank_no'),
    bankName: text('bank_name'),
    teacherImageFileId: integer('teacher_image_file_id').references(
      () => files.id,
    ),
    teacherGrade: text('teacher_grade'),
    teacherEducation: text('teacher_education'),
    teacherDescription: text('teacher_description'),
    legacyId: integer('legacy_id'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  
    data: text('data').notNull().default('{}'),
    deletedAt: text('deleted_at'),
  },
  (t) => [uniqueIndex('teacher_profiles_teacher_idx').on(t.teacherId)],
)

export const teacherScoreLinks = sqliteTable(
  'teacher_score_links',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    teacherId: integer('teacher_id')
      .notNull()
      .references(() => teachers.id),
    tokenHash: text('token_hash').notNull(),
    expiresAt: text('expires_at').notNull(),
    revokedAt: text('revoked_at'),
    lastUsedAt: text('last_used_at'),
    createdBy: integer('created_by').references(() => users.id),
    createdAt: text('created_at').notNull(),

    data: text('data').notNull().default('{}'),
    deletedAt: text('deleted_at'),
  },
  (t) => [
    uniqueIndex('teacher_score_links_token_idx').on(t.tokenHash),
    index('teacher_score_links_teacher_idx').on(t.teacherId),
  ],
)

export const students = sqliteTable(
  'students',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    uuid: text('uuid').notNull(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id),
    status: text('status', {
      enum: ['active', 'inactive', 'removed', 'waiting'],
    })
      .notNull()
      .default('waiting'),
    mode: text('mode', { enum: ['kbo', 'kbi', 'kbb'] }).notNull(),
    intake: text('intake').notNull(),
    currentTeacherId: integer('current_teacher_id').references(
      () => teachers.id,
    ),
    currentPackageId: integer('current_package_id'),
    defaultPackageId: integer('default_package_id'),
    currentModule: text('current_module'),
    currentPage: integer('current_page'),
    legacyId: integer('legacy_id'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  
    data: text('data').notNull().default('{}'),
    deletedAt: text('deleted_at'),
  },
  (t) => [
    uniqueIndex('students_uuid_idx').on(t.uuid),
    uniqueIndex('students_legacy_idx').on(t.legacyId),
    index('students_status_idx').on(t.status),
    index('students_user_idx').on(t.userId),
    index('students_teacher_idx').on(t.currentTeacherId),
  ],
)

export const studentProfiles = sqliteTable(
  'student_profiles',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    studentId: integer('student_id')
      .notNull()
      .references(() => students.id),
    joinReason: text('join_reason'),
    goal: text('goal'),
    prevExperience: text('prev_experience'),
    tag: text('tag'),
    legacyId: integer('legacy_id'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  
    data: text('data').notNull().default('{}'),
    deletedAt: text('deleted_at'),
  },
  (t) => [uniqueIndex('student_profiles_student_idx').on(t.studentId)],
)

export const studentStatusEvents = sqliteTable(
  'student_status_events',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    studentId: integer('student_id')
      .notNull()
      .references(() => students.id),
    status: text('status', {
      enum: ['active', 'inactive', 'removed', 'waiting'],
    }).notNull(),
    effectiveDate: text('effective_date').notNull(),
    reason: text('reason'),
    createdBy: integer('created_by').references(() => users.id),
    createdAt: text('created_at').notNull(),
    legacyId: integer('legacy_id'),
  
    data: text('data').notNull().default('{}'),
    deletedAt: text('deleted_at'),
  },
  (t) => [
    index('student_status_events_student_idx').on(t.studentId),
    index('student_status_events_status_idx').on(t.status),
  ],
)

export const packages = sqliteTable(
  'packages',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    code: text('code').notNull(),
    name: text('name').notNull(),
    mode: text('mode', { enum: ['kbo', 'kbi', 'kbb'] }).notNull(),
    priceSen: integer('price_sen').notNull(),
    credit: integer('credit').notNull(),
    creditHour: real('credit_hour').notNull(),
    firstMonthOnly: integer('first_month_only', { mode: 'boolean' })
      .notNull()
      .default(false),
    isDefault: integer('is_default', { mode: 'boolean' })
      .notNull()
      .default(false),
    status: text('status', { enum: ['active', 'inactive', 'archived'] })
      .notNull()
      .default('active'),
    sort: integer('sort').notNull().default(0),
    legacyId: integer('legacy_id'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  
    data: text('data').notNull().default('{}'),
    deletedAt: text('deleted_at'),
  },
  (t) => [
    uniqueIndex('packages_code_idx').on(t.code),
    uniqueIndex('packages_legacy_idx').on(t.legacyId),
    index('packages_status_idx').on(t.status),
  ],
)

export const studentPackages = sqliteTable(
  'student_packages',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    studentId: integer('student_id')
      .notNull()
      .references(() => students.id),
    packageId: integer('package_id')
      .notNull()
      .references(() => packages.id),
    startMonth: text('start_month').notNull(),
    endMonth: text('end_month'),
    isDefault: integer('is_default', { mode: 'boolean' })
      .notNull()
      .default(false),
    createdAt: text('created_at').notNull(),
  
    data: text('data').notNull().default('{}'),
    deletedAt: text('deleted_at'),
  },
  (t) => [
    uniqueIndex('student_packages_unique_idx').on(
      t.studentId,
      t.packageId,
      t.startMonth,
    ),
    index('student_packages_student_idx').on(t.studentId),
    index('student_packages_package_idx').on(t.packageId),
  ],
)

export const modules = sqliteTable(
  'modules',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    name: text('name').notNull(),
    chapter: text('chapter').notNull(),
    chapterLabel: text('chapter_label'),
    chapterFrom: integer('chapter_from').notNull(),
    chapterTo: integer('chapter_to').notNull(),
    checklist: text('checklist'),
    legacyId: integer('legacy_id'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  
    data: text('data').notNull().default('{}'),
    deletedAt: text('deleted_at'),
  },
  (t) => [
    uniqueIndex('modules_legacy_idx').on(t.legacyId),
    index('modules_name_idx').on(t.name),
  ],
)

export const chapterChecklists = sqliteTable(
  'chapter_checklists',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    moduleId: integer('module_id')
      .notNull()
      .references(() => modules.id),
    name: text('name').notNull(),
    available: integer('available', { mode: 'boolean' })
      .notNull()
      .default(true),
    createdAt: text('created_at').notNull(),
  
    data: text('data').notNull().default('{}'),
    deletedAt: text('deleted_at'),
  },
  (t) => [index('chapter_checklists_module_idx').on(t.moduleId)],
)

export const classes = sqliteTable(
  'classes',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    uuid: text('uuid').notNull(),
    studentId: integer('student_id')
      .notNull()
      .references(() => students.id),
    teacherId: integer('teacher_id')
      .notNull()
      .references(() => teachers.id),
    moduleId: integer('module_id').references(() => modules.id),
    status: text('status', {
      enum: ['active', 'rescheduled', 'inactive', 'removed'],
    })
      .notNull()
      .default('active'),
    remarks: text('remarks'),
    transferredFromTeacherId: integer('transferred_from_teacher_id').references(
      () => teachers.id,
    ),
    transferredToTeacherId: integer('transferred_to_teacher_id').references(
      () => teachers.id,
    ),
    startedAt: text('started_at').notNull(),
    endedAt: text('ended_at'),
    legacyId: integer('legacy_id'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  
    data: text('data').notNull().default('{}'),
    deletedAt: text('deleted_at'),
  },
  (t) => [
    uniqueIndex('classes_uuid_idx').on(t.uuid),
    uniqueIndex('classes_legacy_idx').on(t.legacyId),
    index('classes_teacher_idx').on(t.teacherId, t.status),
    index('classes_student_idx').on(t.studentId, t.status),
  ],
)

// ═══════════════════════════════════════════════════════════════════════════
// Lessons
// ═══════════════════════════════════════════════════════════════════════════

export const classSchedules = sqliteTable(
  'class_schedules',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    uuid: text('uuid').notNull(),
    classId: integer('class_id')
      .notNull()
      .references(() => classes.id),
    teacherId: integer('teacher_id')
      .notNull()
      .references(() => teachers.id),
    studentId: integer('student_id')
      .notNull()
      .references(() => students.id),
    day: text('day', {
      enum: [
        'monday',
        'tuesday',
        'wednesday',
        'thursday',
        'friday',
        'saturday',
        'sunday',
      ],
    }).notNull(),
    startTime: text('start_time').notNull(),
    endTime: text('end_time').notNull(),
    status: text('status', { enum: ['active', 'paused'] })
      .notNull()
      .default('active'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  
    data: text('data').notNull().default('{}'),
    deletedAt: text('deleted_at'),
  },
  (t) => [
    uniqueIndex('class_schedules_uuid_idx').on(t.uuid),
    uniqueIndex('class_schedules_teacher_slot_idx').on(
      t.teacherId,
      t.day,
      t.startTime,
    ),
    uniqueIndex('class_schedules_student_slot_idx').on(
      t.studentId,
      t.day,
      t.startTime,
    ),
    index('class_schedules_class_idx').on(t.classId),
  ],
)

export const lessons = sqliteTable(
  'lessons',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    uuid: text('uuid').notNull(),
    classId: integer('class_id')
      .notNull()
      .references(() => classes.id),
    teacherId: integer('teacher_id')
      .notNull()
      .references(() => teachers.id),
    studentId: integer('student_id')
      .notNull()
      .references(() => students.id),
    date: text('date').notNull(),
    periodMonth: text('period_month').notNull(),
    timeStart: text('time_start'),
    timeEnd: text('time_end'),
    attended: integer('attended', { mode: 'boolean' })
      .notNull()
      .default(true),
    absentReason: text('absent_reason'),
    credit: integer('credit').notNull(),
    creditHour: real('credit_hour').notNull(),
    moduleName: text('module_name'),
    chapter: text('chapter'),
    pageFrom: integer('page_from'),
    pageTo: integer('page_to'),
    checklist: text('checklist'),
    grade: text('grade', { enum: ['A', 'B', 'C'] }),
    remarks: text('remarks'),
    createdBy: integer('created_by')
      .notNull()
      .references(() => users.id),
    createdAt: text('created_at').notNull(),
    correctedBy: integer('corrected_by').references(() => users.id),
    correctedAt: text('corrected_at'),
    correctionReason: text('correction_reason'),
    legacyId: integer('legacy_id'),
  
    data: text('data').notNull().default('{}'),
    deletedAt: text('deleted_at'),
  },
  (t) => [
    uniqueIndex('lessons_uuid_idx').on(t.uuid),
    uniqueIndex('lessons_class_date_idx').on(t.classId, t.date),
    index('lessons_teacher_date_idx').on(t.teacherId, t.date),
    index('lessons_student_date_idx').on(t.studentId, t.date),
    index('lessons_month_idx').on(t.periodMonth),
  ],
)

export const lessonCorrections = sqliteTable(
  'lesson_corrections',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    uuid: text('uuid').notNull(),
    lessonId: integer('lesson_id')
      .notNull()
      .references(() => lessons.id),
    requestedBy: integer('requested_by')
      .notNull()
      .references(() => users.id),
    reason: text('reason').notNull(),
    proposed: text('proposed').notNull(),
    status: text('status', { enum: ['pending', 'approved', 'rejected'] })
      .notNull()
      .default('pending'),
    decidedBy: integer('decided_by').references(() => users.id),
    decidedAt: text('decided_at'),
    decisionNote: text('decision_note'),
    periodMonth: text('period_month').notNull(),
    createdAt: text('created_at').notNull(),
  
    data: text('data').notNull().default('{}'),
    deletedAt: text('deleted_at'),
  },
  (t) => [
    uniqueIndex('lesson_corrections_uuid_idx').on(t.uuid),
    index('lesson_corrections_status_idx').on(t.status),
    index('lesson_corrections_lesson_idx').on(t.lessonId),
  ],
)

export const classCancellations = sqliteTable(
  'class_cancellations',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    uuid: text('uuid').notNull(),
    classId: integer('class_id')
      .notNull()
      .references(() => classes.id),
    date: text('date').notNull(),
    periodMonth: text('period_month').notNull(),
    canceledBy: text('canceled_by', {
      enum: ['student', 'teacher', 'centre'],
    }).notNull(),
    reason: text('reason').notNull(),
    newDate: text('new_date'),
    newTime: text('new_time'),
    status: text('status', { enum: ['pending', 'rescheduled', 'closed'] })
      .notNull()
      .default('pending'),
    followUpAt: text('follow_up_at'),
    followUpBy: integer('follow_up_by').references(() => users.id),
    followUpRemarks: text('follow_up_remarks'),
    createdBy: integer('created_by')
      .notNull()
      .references(() => users.id),
    createdAt: text('created_at').notNull(),
  
    data: text('data').notNull().default('{}'),
    deletedAt: text('deleted_at'),
  },
  (t) => [
    uniqueIndex('class_cancellations_uuid_idx').on(t.uuid),
    uniqueIndex('class_cancellations_class_date_idx').on(t.classId, t.date),
    index('class_cancellations_class_idx').on(t.classId),
    index('class_cancellations_month_idx').on(t.periodMonth),
  ],
)

// ═══════════════════════════════════════════════════════════════════════════
// Credits, invoices, payments, payouts
// ═══════════════════════════════════════════════════════════════════════════

export const creditLedger = sqliteTable(
  'credit_ledger',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    studentId: integer('student_id')
      .notNull()
      .references(() => students.id),
    delta: integer('delta').notNull(),
    reason: text('reason', {
      enum: [
        'monthly_grant',
        'lesson_attended',
        'carry_forward',
        'carry_forward_expired',
        'manual_adjustment',
        'burn',
        'migration_opening',
        'reversal',
      ],
    }).notNull(),
    refType: text('ref_type'),
    refId: text('ref_id'),
    periodMonth: text('period_month').notNull(),
    note: text('note'),
    idempotencyKey: text('idempotency_key').notNull(),
    createdBy: integer('created_by').references(() => users.id),
    createdAt: text('created_at').notNull(),
  
    data: text('data').notNull().default('{}'),
    deletedAt: text('deleted_at'),
  },
  (t) => [
    uniqueIndex('credit_ledger_idempotency_idx').on(t.idempotencyKey),
    index('credit_ledger_student_idx').on(t.studentId, t.periodMonth),
    index('credit_ledger_month_idx').on(t.periodMonth),
  ],
)

export const invoices = sqliteTable(
  'invoices',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    uuid: text('uuid').notNull(),
    studentId: integer('student_id')
      .notNull()
      .references(() => students.id),
    periodMonth: text('period_month').notNull(),
    packageId: integer('package_id')
      .notNull()
      .references(() => packages.id),
    packageCode: text('package_code').notNull(),
    amountSen: integer('amount_sen').notNull(),
    carryforwardCredit: integer('carryforward_credit')
      .notNull()
      .default(0),
    status: text('status', {
      enum: ['unpaid', 'partial', 'paid', 'void', 'carried_forward'],
    })
      .notNull()
      .default('unpaid'),
    issuedAt: text('issued_at').notNull(),
    dueDate: text('due_date'),
    voidedAt: text('voided_at'),
    voidReason: text('void_reason'),
    createdBy: integer('created_by').references(() => users.id),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
    legacyId: integer('legacy_id'),
  
    data: text('data').notNull().default('{}'),
    deletedAt: text('deleted_at'),
  },
  (t) => [
    uniqueIndex('invoices_uuid_idx').on(t.uuid),
    uniqueIndex('invoices_student_month_idx').on(t.studentId, t.periodMonth),
    index('invoices_month_idx').on(t.periodMonth),
    index('invoices_status_idx').on(t.status),
    index('invoices_issued_idx').on(t.issuedAt, t.id),
    index('invoices_month_issued_idx').on(t.periodMonth, t.issuedAt, t.id),
  ],
)

export const invoiceLines = sqliteTable(
  'invoice_lines',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    invoiceId: integer('invoice_id')
      .notNull()
      .references(() => invoices.id),
    type: text('type', {
      enum: ['package', 'adjustment', 'carry_forward', 'credit_note'],
    }).notNull(),
    description: text('description').notNull(),
    amountSen: integer('amount_sen').notNull(),
    quantity: integer('quantity').notNull().default(1),
    metadata: text('metadata'),
    createdAt: text('created_at').notNull(),
  
    data: text('data').notNull().default('{}'),
    deletedAt: text('deleted_at'),
  },
  (t) => [index('invoice_lines_invoice_idx').on(t.invoiceId)],
)

export const payments = sqliteTable(
  'payments',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    uuid: text('uuid').notNull(),
    invoiceId: integer('invoice_id').references(() => invoices.id),
    studentId: integer('student_id')
      .notNull()
      .references(() => students.id),
    amountSen: integer('amount_sen').notNull(),
    method: text('method', {
      enum: ['bayarcash', 'billplz', 'bank_transfer', 'cash', 'manual'],
    }).notNull(),
    vendor: text('vendor'),
    vendorReference: text('vendor_reference'),
    vendorUrl: text('vendor_url'),
    status: text('status', {
      enum: ['pending', 'succeeded', 'failed', 'refunded'],
    })
      .notNull()
      .default('pending'),
    proofFileId: integer('proof_file_id').references(() => files.id),
    periodMonth: text('period_month').notNull(),
    paidAt: text('paid_at'),
    recordedBy: integer('recorded_by').references(() => users.id),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
    legacyId: integer('legacy_id'),
  
    data: text('data').notNull().default('{}'),
    deletedAt: text('deleted_at'),
  },
  (t) => [
    uniqueIndex('payments_uuid_idx').on(t.uuid),
    index('payments_invoice_idx').on(t.invoiceId),
    index('payments_invoice_status_idx').on(t.invoiceId, t.status),
    index('payments_student_idx').on(t.studentId),
    index('payments_month_idx').on(t.periodMonth),
    index('payments_status_idx').on(t.status),
  ],
)

export const receipts = sqliteTable(
  'receipts',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    uuid: text('uuid').notNull(),
    receiptNumber: text('receipt_number').notNull(),
    paymentId: integer('payment_id')
      .notNull()
      .references(() => payments.id),
    invoiceId: integer('invoice_id').references(() => invoices.id),
    amountSen: integer('amount_sen').notNull(),
    periodMonth: text('period_month').notNull(),
    issuedAt: text('issued_at').notNull(),
    issuedBy: integer('issued_by').references(() => users.id),
    voidedAt: text('voided_at'),
    createdAt: text('created_at').notNull(),
    legacyId: integer('legacy_id'),
  
    data: text('data').notNull().default('{}'),
    deletedAt: text('deleted_at'),
  },
  (t) => [
    uniqueIndex('receipts_uuid_idx').on(t.uuid),
    uniqueIndex('receipts_number_idx').on(t.receiptNumber),
    index('receipts_payment_idx').on(t.paymentId),
    index('receipts_month_idx').on(t.periodMonth),
  ],
)

export const payouts = sqliteTable(
  'payouts',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    uuid: text('uuid').notNull(),
    teacherId: integer('teacher_id')
      .notNull()
      .references(() => teachers.id),
    periodMonth: text('period_month').notNull(),
    amountSen: integer('amount_sen').notNull(),
    status: text('status', {
      enum: ['draft', 'submitted', 'approved', 'paid', 'void'],
    })
      .notNull()
      .default('draft'),
    remarks: text('remarks'),
    approvedBy: integer('approved_by').references(() => users.id),
    approvedAt: text('approved_at'),
    paidAt: text('paid_at'),
    paymentReference: text('payment_reference'),
    createdBy: integer('created_by').references(() => users.id),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
    voidedAt: text('voided_at'),
    voidReason: text('void_reason'),
    legacyId: integer('legacy_id'),
  
    data: text('data').notNull().default('{}'),
    deletedAt: text('deleted_at'),
  },
  (t) => [
    uniqueIndex('payouts_uuid_idx').on(t.uuid),
    index('payouts_teacher_idx').on(t.teacherId),
    index('payouts_month_idx').on(t.periodMonth),
    index('payouts_status_idx').on(t.status),
  ],
)

export const payoutItems = sqliteTable(
  'payout_items',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    payoutId: integer('payout_id')
      .notNull()
      .references(() => payouts.id),
    label: text('label').notNull(),
    amountSen: integer('amount_sen').notNull(),
    note: text('note'),
    createdAt: text('created_at').notNull(),
  
    data: text('data').notNull().default('{}'),
    deletedAt: text('deleted_at'),
  },
  (t) => [index('payout_items_payout_idx').on(t.payoutId)],
)

export const payoutProofs = sqliteTable(
  'payout_proofs',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    payoutId: integer('payout_id')
      .notNull()
      .references(() => payouts.id),
    fileId: integer('file_id')
      .notNull()
      .references(() => files.id),
    createdAt: text('created_at').notNull(),
  
    data: text('data').notNull().default('{}'),
    deletedAt: text('deleted_at'),
  },
  (t) => [index('payout_proofs_payout_idx').on(t.payoutId)],
)

// ═══════════════════════════════════════════════════════════════════════════
// Notifications and tickets
// ═══════════════════════════════════════════════════════════════════════════

export const notificationTemplates = sqliteTable(
  'notification_templates',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    key: text('key').notNull(),
    channel: text('channel', {
      enum: ['whatsapp', 'email', 'in_app'],
    }).notNull(),
    locale: text('locale', { enum: ['ms', 'en'] }).notNull(),
    body: text('body').notNull(),
    variables: text('variables'),
    status: text('status', { enum: ['active', 'inactive'] })
      .notNull()
      .default('active'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  
    data: text('data').notNull().default('{}'),
    deletedAt: text('deleted_at'),
  },
  (t) => [
    uniqueIndex('notification_templates_key_idx').on(
      t.key,
      t.channel,
      t.locale,
    ),
  ],
)

export const notifications = sqliteTable(
  'notifications',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    uuid: text('uuid').notNull(),
    recipient: text('recipient').notNull(),
    channel: text('channel', {
      enum: ['whatsapp', 'email', 'in_app'],
    }).notNull(),
    templateKey: text('template_key').notNull(),
    locale: text('locale', { enum: ['ms', 'en'] }).notNull(),
    payload: text('payload'),
    idempotencyKey: text('idempotency_key'),
    refType: text('ref_type'),
    refId: text('ref_id'),
    providerMessageId: text('provider_message_id'),
    providerResponse: text('provider_response'),
    status: text('status', {
      enum: ['pending', 'sent', 'failed', 'cancelled'],
    })
      .notNull()
      .default('pending'),
    attempts: integer('attempts').notNull().default(0),
    error: text('error'),
    periodMonth: text('period_month').notNull(),
    lastAttemptAt: text('last_attempt_at'),
    nextAttemptAt: text('next_attempt_at'),
    sentAt: text('sent_at'),
    createdAt: text('created_at').notNull(),
  
    data: text('data').notNull().default('{}'),
    deletedAt: text('deleted_at'),
  },
  (t) => [
    uniqueIndex('notifications_uuid_idx').on(t.uuid),
    uniqueIndex('notifications_idempotency_idx').on(t.idempotencyKey),
    index('notifications_status_idx').on(t.status),
    index('notifications_month_idx').on(t.periodMonth),
  ],
)

export const messageConsents = sqliteTable(
  'message_consents',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    phone: text('phone').notNull(),
    optOutBroadcast: integer('opt_out_broadcast', { mode: 'boolean' })
      .notNull()
      .default(false),
    note: text('note'),
    updatedAt: text('updated_at').notNull(),
    createdAt: text('created_at').notNull(),
  
    data: text('data').notNull().default('{}'),
    deletedAt: text('deleted_at'),
  },
  (t) => [uniqueIndex('message_consents_phone_idx').on(t.phone)],
)

export const broadcasts = sqliteTable(
  'broadcasts',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    uuid: text('uuid').notNull(),
    title: text('title').notNull(),
    templateKey: text('template_key').notNull(),
    locale: text('locale', { enum: ['ms', 'en'] }).notNull(),
    body: text('body').notNull(),
    audience: text('audience', {
      enum: ['students', 'teachers', 'all'],
    }).notNull(),
    status: text('status', {
      enum: ['draft', 'sending', 'sent', 'failed', 'cancelled'],
    })
      .notNull()
      .default('draft'),
    recipientCount: integer('recipient_count').notNull().default(0),
    sentCount: integer('sent_count').notNull().default(0),
    failedCount: integer('failed_count').notNull().default(0),
    createdBy: integer('created_by').references(() => users.id),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  
    data: text('data').notNull().default('{}'),
    deletedAt: text('deleted_at'),
  },
  (t) => [
    uniqueIndex('broadcasts_uuid_idx').on(t.uuid),
    index('broadcasts_status_idx').on(t.status),
  ],
)

export const tickets = sqliteTable(
  'tickets',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    uuid: text('uuid').notNull(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id),
    status: text('status', {
      enum: ['open', 'wip', 'donefix', 'nofix', 'expired'],
    })
      .notNull()
      .default('open'),
    department: text('department', {
      enum: ['admin', 'sales', 'finance', 'tech'],
    }),
    category: text('category'),
    description: text('description').notNull(),
    metadata: text('metadata'),
    openDate: text('open_date').notNull(),
    periodMonth: text('period_month').notNull(),
    wipBy: integer('wip_by').references(() => users.id),
    closedBy: integer('closed_by').references(() => users.id),
    closedAt: text('closed_at'),
    tag1: text('tag_1'),
    tag2: text('tag_2'),
    tag3: text('tag_3'),
    elapsedDays: real('elapsed_days'),
    createdAt: text('created_at').notNull(),
  
    data: text('data').notNull().default('{}'),
    deletedAt: text('deleted_at'),
  },
  (t) => [
    uniqueIndex('tickets_uuid_idx').on(t.uuid),
    index('tickets_status_idx').on(t.status),
    index('tickets_open_date_idx').on(t.openDate),
    index('tickets_month_idx').on(t.periodMonth),
  ],
)

export const ticketMessages = sqliteTable(
  'ticket_messages',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    uuid: text('uuid').notNull(),
    ticketId: integer('ticket_id')
      .notNull()
      .references(() => tickets.id),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id),
    message: text('message').notNull(),
    internal: integer('internal', { mode: 'boolean' })
      .notNull()
      .default(false),
    createdAt: text('created_at').notNull(),
  
    data: text('data').notNull().default('{}'),
    deletedAt: text('deleted_at'),
  },
  (t) => [
    uniqueIndex('ticket_messages_uuid_idx').on(t.uuid),
    index('ticket_messages_ticket_idx').on(t.ticketId),
  ],
)

// ═══════════════════════════════════════════════════════════════════════════
// Types
// ═══════════════════════════════════════════════════════════════════════════

export type User = typeof users.$inferSelect
export type NewUser = typeof users.$inferInsert
export type Role = typeof roles.$inferSelect
export type PermissionRow = typeof permissions.$inferSelect
export type Teacher = typeof teachers.$inferSelect
export type Student = typeof students.$inferSelect
export type Package = typeof packages.$inferSelect
export type Class = typeof classes.$inferSelect
export type Lesson = typeof lessons.$inferSelect
export type NewLesson = typeof lessons.$inferInsert
export type CreditEntry = typeof creditLedger.$inferSelect
export type Invoice = typeof invoices.$inferSelect
export type Payment = typeof payments.$inferSelect
export type Payout = typeof payouts.$inferSelect
export type AuthSession = typeof authSessions.$inferSelect
