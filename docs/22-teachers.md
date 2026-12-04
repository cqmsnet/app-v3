# 22 — Teachers

**Status:** Implemented locally
**Last updated:** 2026-12-03
**Source:** v2 teacher forms, teacher model, payout levels and schedule tables

---

## v2 findings

| Item | v2 reality |
|---|---:|
| Teachers | 85 |
| Active | 32 (31 teacher + 1 supervisor) |
| Terminated | 53 |
| Teacher users with bcrypt password | 44 |
| Teacher users with no password | 41 |
| Teacher users with no email | 40 |
| Active teachers with no email/password | 8 |
| `payout_level` rows | 124 |
| `teacher_schedule` rows | 2,132 |
| Blocked schedule rows | 1,584 |
| Assigned schedule rows | 548 |
| Schedule range | 07:00–23:00 |
| Days | Monday–Sunday |

The active v2 flow is `teacher_form_simple` with `m_teacher_form_v.php`.

The stale `User::teacher_list()` queries `users` and `accesses`, which do not
exist in the live database. It is not copied.

The large `teacher_form.php` HR form is unfinished and is not migrated.

---

## Locked decisions

| Decision | Value |
|---|---|
| Teacher statuses | `active`, `inactive`, `probation`, `terminated` |
| Code and database language | English |
| Supervisor UI label | **Penyelia** |
| Active teacher without email | Allowed; cannot log in until email is added |
| Teacher edits own schedule | Yes |
| Teacher code change | Super Admin only |
| Bank details | Migrated now |
| Schedule range | 07:00–23:00 |
| Unused HR form fields | Not migrated |
| Payout calculation | Manual only |

---

## Schema additions

| Table / field | Purpose |
|---|---|
| `user_profiles` | v2 `user_info` |
| `teacher_profiles` | Bank details, education, description, image |
| `class_schedules` | Weekly class assignment |
| `user_invites` | Teacher account activation |
| `teachers.legacy_pay_grade` | Preserve v2 `ft`, `pt`, `ftp` |
| `teachers.status` | Added `inactive` |
| `teacher_slots.status` | `available` or `blocked` |
| `teacher_terms.terma` | `supervisor`, `probation`, `fulltime`, `parttime` |

v2 `coordinator` maps to v3 `supervisor`. The UI displays `Penyelia`.

---

## API

```text
GET    /api/v1/teachers
POST   /api/v1/teachers
GET    /api/v1/teachers/:uuid
PATCH  /api/v1/teachers/:uuid
PATCH  /api/v1/teachers/:uuid/status
GET    /api/v1/teachers/:uuid/terms
POST   /api/v1/teachers/:uuid/terms
GET    /api/v1/teachers/:uuid/schedule
PUT    /api/v1/teachers/:uuid/schedule/:day/:startTime
POST   /api/v1/teachers/:uuid/invite
POST   /api/v1/auth/accept-invite
```

All teacher routes require authentication and the Operations Admin role, with
Super Admin bypass.

Teacher code changes are rejected unless the session holds `super_admin`.

---

## UI

Implemented application screens:

- `/teachers` — list, search and filters
- `/teachers/new` — create teacher
- `/teachers/:uuid` — detail with tabs
- `/teachers/:uuid/edit` — edit teacher
- `/teachers/:uuid/schedule` — weekly schedule grid
- `/accept-invite` — set password from an invite

Detail tabs:

- Overview
- Students
- Schedule
- Lessons
- Payouts
- Terms

Teacher type and terms display `Guru` and `Penyelia` where appropriate.

---

## Schedule

v2 `teacher_schedule` is split:

| v2 | v3 |
|---|---|
| `student_id = 'block'` | `teacher_slots` with `blocked` |
| Student assigned | `class_schedules` |
| Empty/available | `teacher_slots` available |

The teacher schedule screen supports toggling availability, blocking slots,
assigning a student with an active class, and removing an assignment. See
[`25-schedules.md`](./25-schedules.md).

---

## Teacher account activation

v2 has 41 teacher users without passwords.

v3 flow:

1. Admin adds an email to the teacher.
2. Admin generates an invite link.
3. Admin sends the link to the teacher.
4. Teacher opens `/accept-invite?token=...`.
5. Teacher sets a password of at least 12 characters.
6. Password is stored with PBKDF2.
7. Teacher logs in with email and password.

Invite links expire after 7 days and are single-use.

If a teacher has no email, the teacher record remains valid but cannot log in
until an email is added.

---

## v2 migration

Command:

```bash
npm run migrate:v2-teachers
```

The script migrates:

- Teacher users
- User profiles
- Teacher records
- Teacher profiles and bank details
- Payout terms
- Teacher schedule slots
- Teacher role assignment

Placeholder emails (`-`, `--`) become `NULL`.
Duplicate or placeholder phones are made unique for migration safety.
Existing PBKDF2 hashes are preserved if a user already logged in.

Remote mode:

```bash
npm run migrate:v2-teachers -- --remote
```

---

## Verification

Local result:

```text
Teachers: 85
Active: 32
Teacher profiles: 85
Teacher terms: 123
Teacher slots: 2,132
Users: 86 (85 teachers + robotys)
```

Teacher API verified:

- List and filters
- Detail
- Terms
- Schedule
- Create teacher
- Update status
- Block a schedule slot
- Invite generation
- Accept invite
- Teacher login

Temporary test records were removed after verification.

---

## Pending

- Teacher self-service view
- Device/session listing
- Full permissions matrix enforcement
- Email delivery for invites
- Teacher profile image migration to R2

---

## Known gaps

- Term count is 123 because one v2 teacher had overlapping term months.
- Invite links are generated but not emailed automatically.
- Teacher schedule shows booked rows, but assigning a new student to a slot is
  not exposed in the UI yet.
