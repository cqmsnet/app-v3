# 03 — Data Model

**Status:** Proposed schema direction
**Last updated:** 2026-12-02

---

## Core conventions

| Concern | Rule |
|---|---|
| Money | Integer sen. `RM35.00` is `3500`. |
| Credit | Integer units in an append-only ledger. |
| Credit hour | Decimal with 0.5 increments only. |
| Time | UTC ISO 8601 text. Display in `Asia/Kuala_Lumpur`. |
| Date | `YYYY-MM-DD` text. |
| Month | `YYYY-MM` text. |
| Internal ID | `id` integer primary key autoincrement, always first. |
| Public ID | `uuid`, always last, unique. Existing rows keep legacy UUIDs; new rows use `{prefix}-{uuidv7}`. |
| Model prefix | Three characters: `usr`, `app`, `stu`, `tch`, `cls`, `les`, `inv`, `pay`, `rcp`, `pot`, `tkt`, etc. |
| Data column | `data` JSON object for every non-indexed field. |
| Indexed columns | Only fields used by search, filter, joins or reports stay as columns. |
| Soft delete | `deleted_at` on every table. No hard deletes. |
| Timestamps | `created_at` and `updated_at` live inside `data` unless indexed. |
| Foreign keys | Explicit FK columns stay; no cascade update or delete. |
| Join tables | Use `id` as the primary key; no composite primary-key constraint. |
| Legacy trace | `legacy_id` inside `data` unless indexed. |
| Archive | `period_month` stays a column where reports filter by month. |
| Concurrency | `version` inside `data` unless used for conditional updates. |

### Model table shape

```text
id              integer primary key autoincrement
<indexed columns and FK columns>
data            JSON text, default '{}'
deleted_at
uuid            text unique, always last
```

`data` is the default home for descriptive, free-text, provider payload and
rarely queried fields. Promote a field to a real column only when the UI, report
or query needs to index/filter it.

UUIDs use UUIDv7:

```text
usr-0190f2c4-...
app-0190f2c4-...
stu-0190f2c4-...
```

No foreign key may use `ON UPDATE CASCADE` or `ON DELETE CASCADE`.

---

## Relationship overview

```mermaid
erDiagram
    users ||--o{ user_roles : has
    roles ||--o{ user_roles : grants
    roles ||--o{ role_permissions : contains
    permissions ||--o{ role_permissions : included
    users ||--o{ user_permissions : overrides
    users ||--o{ auth_sessions : owns

    users ||--o| teachers : profile
    users ||--o| students : profile
    teachers ||--o{ teacher_terms : employed_under
    teachers ||--o{ teacher_slots : available
    teachers ||--o{ classes : teaches
    students ||--o{ classes : attends
    classes ||--o{ lessons : produces
    lessons ||--o{ lesson_corrections : corrected_by

    packages ||--o{ student_packages : assigned
    students ||--o{ student_packages : holds
    students ||--o{ credit_ledger : owns
    students ||--o{ invoices : billed
    invoices ||--o{ payments : paid_by
    payments ||--o| receipts : produces
    teachers ||--o{ payouts : receives
    payouts ||--o{ payout_proofs : evidenced_by

    files ||--o{ payments : proof
    files ||--o{ payouts : proof
```

---

## Identity and access

| Table | Purpose |
|---|---|
| `users` | Person identity: name, phone, email, password hash, status, locale |
| `roles` | Named bundles of permissions |
| `permissions` | Stable capability codes |
| `role_permissions` | Permission-to-role mapping |
| `user_roles` | Role assignments, optional expiry |
| `user_permissions` | Per-user grant or deny override |
| `auth_sessions` | Web sessions and native access/refresh tokens |
| `audit_log` | Who did what, before and after |
| `settings` | System configuration, JSON values |

A user can hold multiple roles and direct permissions. Effective permission is
resolved by combining roles and overrides. Deny overrides win.

### Auth sessions

`auth_sessions` supports both web and native clients.

| Field | Purpose |
|---|---|
| `id` | Internal ID |
| `user_id` | Owner |
| `client_type` | `web`, `ios`, `android`, `api` |
| `session_token_hash` | Hashed web session or access token |
| `refresh_token_hash` | Hashed refresh token, native only |
| `access_expires_at` | Access expiry |
| `refresh_expires_at` | Refresh expiry, native only |
| `last_seen_at` | Last activity |
| `device_label` | Human-friendly device name |
| `user_agent` | Client metadata |
| `ip_address` | Last known IP |
| `revoked_at` | Revocation timestamp |
| `revoke_reason` | Reason |
| `created_at` | Creation time |

Store hashes only. Never store raw session or refresh tokens.

---

## People and teaching

| Table | Purpose |
|---|---|
| `teachers` | Teacher profile: code, type, status, joined/left dates |
| `teacher_terms` | Effective-dated employment terms for records and reporting |
| `teacher_slots` | Weekly availability in 30-minute slots |
| `students` | Student profile: status, mode, intake, current module/page |
| `student_packages` | Package assignments over time, including default package |
| `classes` | Student-teacher-module relationship |
| `modules` | Curriculum modules and page ranges |
| `chapter_checklists` | Checklist items per module/chapter |

Teacher statuses: `active`, `probation`, `terminated`.
Student statuses: `active`, `inactive`, `removed`, and optionally `waiting`.
Class statuses: `active`, `rescheduled`, `inactive`, `removed`.

---

## Lessons

| Table | Purpose |
|---|---|
| `lessons` | Delivered lesson, attendance, score, credit |
| `lesson_corrections` | Requested corrections after the edit window |
| `class_cancellations` | Cancelled or rescheduled class with reason |

Lesson fields include class, teacher, student, date, time, module, page range,
checklist, grade, remarks, credit, credit hour and attendance.

A lesson is the source of truth for teaching activity and manual payout review.

---

## Packages, credits and billing

| Table | Purpose |
|---|---|
| `packages` | Sellable package: code, mode, price, credits, credit hours |
| `credit_ledger` | Append-only credit movements |
| `invoices` | Monthly amount owed by a student |
| `invoice_lines` | Optional itemisation of package and adjustments |
| `payments` | Money received or attempted |
| `receipts` | Official receipt issued for a payment |

### Credit ledger

Balance is `SUM(delta)` for a student. There is no mutable balance column.

Entry reasons:

- `monthly_grant`
- `lesson_attended`
- `carry_forward`
- `manual_adjustment`
- `burn`
- `migration_opening`
- `reversal`

Every entry has `idempotency_key`, `period_month`, `ref_type`, `ref_id` and
`created_by`.

### Invoice

An invoice snapshots the package and amount for a month. It must not depend on
the package's current price after issuance.

Possible statuses: `unpaid`, `partial`, `paid`, `void`, `carried_forward`.
The exact set is TBD.

---

## Manual payouts

| Table | Purpose |
|---|---|
| `payouts` | Manual payout record per teacher per month |
| `payout_proofs` | Payment evidence files |
| `payout_items` | Optional manual breakdown lines |

v3 does not calculate payouts. It records amount, month, status, proof,
approval and remarks.

---

## Notifications and files

| Table | Purpose |
|---|---|
| `notification_templates` | Template per key, channel and locale |
| `notifications` | Queued and sent messages with attempts and status |
| `whatsapp_contacts` | Consent, opt-out and phone metadata |
| `files` | R2 object metadata, checksum and ownership |

---

## Tickets

| Table | Purpose |
|---|---|
| `tickets` | Support ticket header |
| `ticket_messages` | Conversation and internal notes |

---

## Archiving — deferred

**Status:** Post-launch. Not part of the launch schema.

Full history remains in D1 at launch. The following design is retained for the
future archive feature.

Future archive tables:

- `archive_manifests` — monthly metadata, row counts, totals and checksums
- `archive_index` — read-only search index for archived records

Suggested `archive_index` fields:

| Field | Purpose |
|---|---|
| `period_month` | Archive month |
| `entity_type` | Lesson, invoice, payment, payout, ticket, audit |
| `entity_id` | Stable identifier inside the archive |
| `display_label` | Human-readable summary |
| `student_id` / `teacher_id` | Common filters |
| `object_key` | R2 object containing the record |
| `record_locator` | Byte offset or row locator |
| `indexed_at` | When the index row was written |

Future archive tables are not created in the launch migration unless they are
needed for forward compatibility. The final index design depends on the archive
format. See [`13-archiving-retention.md`](./13-archiving-retention.md).

---

## Migration fields

Every migrated table should carry:

- `legacy_id` — original v2 integer ID
- `legacy_source` — table name in v2
- `migrated_at` — migration timestamp
- `migration_batch` — batch identifier

This allows traceability and safe re-runs.

---

## Open decisions

- Whether `payments` and `receipts` are separate tables.
- Whether `invoice_lines` is required in the first release.
- Whether `student_packages` replaces `default_package_id` and `package_ids`.
- Exact invoice status set.
- Whether negative credit balances are allowed.
- Whether `auth_sessions` uses a KV cache or is read directly from D1.
- Credential column structure for PBKDF2 parameters.
- D1 capacity monitoring until the archive is delivered.

## Deferred decisions

- Archive format and partition key.
- Whether audit rows are archived with business data.
- Whether `archive_index` is stored only in D1 or also as an R2 sidecar.
- Whether archive browsing needs full-text search or only filtered lists.
