# 14 — Migration and Cutover

**Status:** Production migration complete and validated; UAT remains
**Last updated:** 2026-12-05

---

## Goal

Migrate all v2 data into v3, then operate v3 as the system of record.

Cutover target:

- v3 application: `app.celikquran.com`
- v2 archive: `cqms.net`, kept as-is; access is managed outside this project

The migration must be:

- Repeatable
- Validated
- Traceable
- Reversible before cutover

All launch-scope historical data is imported into D1 at launch. The explicit
exclusions are listed below. Archiving is deferred, so there is no 12-month
retention job or archive browser in the launch scope.

---

## Source

v2 database: MySQL, CodeIgniter 3 application at `../cqms`.

Key source tables:

- `user`, `user_info`
- `teacher`, `teacher_info`, `payout_level`, `teacher_schedule`
- `student`, `student_info`, `inactive_student`, `removed_student`
- `class`
- `lesson`, `canceled_class`, `lesson_update_request`
- `packages`, `student_credit`
- `invoice`, `receipt`
- `payout`
- `tickets`, `ticket_responses`
- `inform_log`, `log_wasap`, `log_wasap_blast`
- `modules`, `chapter_checklist`
- `audit_trail`, `events`

---

## Principles

1. Preserve original IDs as `legacy_id`.
2. Never mutate the source database.
3. Import in dependency order.
4. Validate after every batch.
5. Stop on financial mismatch.
6. Record every transformation.
7. Keep a dry-run mode.
8. Make the import idempotent.

---

## Legacy password hashes

v2 stores bcrypt password hashes. v3 uses PBKDF2-HMAC-SHA-256.

Settled migration path:

1. On login, detect a legacy bcrypt hash.
2. Verify the password against the bcrypt hash once.
3. Rehash the password with PBKDF2.
4. Store the new hash and mark the credential migrated.
5. Reject the login normally if bcrypt verification fails.

A temporary bcrypt verifier is required for migrated accounts only. Do not keep
bcrypt as the primary algorithm.

Fallback for unmigratable accounts: forced password reset.

### Single-user migration utility

For bootstrap access before the full migration:

```bash
npm run migrate:v2-user -- robotys@gmail.com
```

The script:

1. Reads the user from the v2 MySQL database.
2. Copies the bcrypt password hash as-is.
3. Creates or updates the v3 user.
4. Creates the matching role if needed.
5. Assigns the role to the user in `user_roles`.
6. Writes to the local `cqms-dev` D1 database.

The first successful v3 login verifies the legacy bcrypt hash and replaces it
with a PBKDF2 hash.

Environment overrides: `V2_DB_HOST`, `V2_DB_USER`, `V2_DB_PASS`, `V2_DB_NAME`.

This utility is for bootstrap and individual account recovery only.

### Teacher migration

```bash
npm run migrate:v2-teachers
npm run migrate:v2-teachers -- --remote
```

Migrates teacher users, profiles, bank details, teacher records, payout terms,
schedule slots and teacher roles.

### Student migration

```bash
npm run migrate:v2-students
npm run migrate:v2-students -- --remote
```

Migrates packages, modules, students, profiles, classes, status history,
opening credit balances and booked teacher schedule rows.

### Staff migration

```bash
npm run migrate:v2-staff
npm run migrate:v2-staff -- --remote
```

Migrates every remaining v2 user that has no teacher or student record (admin,
root, sales and untyped staff). Staff receive the `super_admin` role because v3
has no separate sales role at launch. Shared historical emails are assigned to
the first migrated account only; the duplicate account keeps its `legacy_id`
and phone, so no user is lost.

### Transaction migration

```bash
npm run migrate:v2-transactions
npm run migrate:v2-transactions -- --remote
```

Migrates lessons, invoices, payments, receipts, manual payouts and payout items,
cancellations, lesson corrections, tickets and ticket messages.

The full business data migration is repeatable because every statement is keyed
by `legacy_id` or a deterministic UUID and uses `INSERT OR IGNORE`,
`ON CONFLICT` or `WHERE NOT EXISTS`.

---

## Mapping

| v2 | v3 | Notes |
|---|---|---|
| `user` | `users` | Preserve status and phone |
| `user_info` | `users` or `user_profiles` | Merge or normalise |
| `teacher` | `teachers` | Map type and status |
| `payout_level` | `teacher_terms` | Preserve effective dates |
| `teacher_schedule` | `teacher_slots` or `class_schedules` | Split availability vs class time |
| `student` | `students` | Map status and package |
| `class` | `classes` | Preserve history |
| `lesson` | `lessons` | Preserve credit and score |
| `canceled_class` | `class_cancellations` | Preserve reason and reschedule |
| `lesson_update_request` | `lesson_corrections` | Map status |
| `packages` | `packages` | Convert money to sen |
| `student_credit` | `credit_ledger` | Opening balance plus reconstructed entries |
| `invoice` | `invoices` | Convert money to sen |
| `receipt` | `payments` / `receipts` | One payment and one receipt per valid v2 receipt |
| `payout` | `payouts` | Manual amount only |
| `tickets` | `tickets` | Preserve status |
| `ticket_responses` | `ticket_messages` | Preserve timestamps |

---

## Steps

### 1. Extract

- Take a consistent MySQL snapshot.
- Store the dump in a secure, access-controlled location.
- Record the snapshot timestamp.

### 2. Profile

- Count rows per table.
- Identify orphans and duplicates.
- Check date ranges and status values.
- Check character encoding.
- Check financial totals.

### 3. Transform

- Normalise phone numbers.
- Convert money to integer sen.
- Normalise dates and times to UTC.
- Map statuses to v3 enums.
- Split combined fields where required.
- Attach `legacy_id` and `migration_batch`.

### 4. Load

- Load reference data first.
- Load people.
- Load classes and schedules.
- Load lessons.
- Load credits.
- Load invoices, payments and receipts.
- Load manual payouts.
- Load tickets and logs.

### 5. Validate

Minimum checks:

- User and student counts.
- Teacher and class counts.
- Lesson counts by month.
- Credit balance per student.
- Invoice totals by month.
- Receipt totals by month.
- Manual payout totals by month.
- Orphan reference checks.
- Duplicate checks.

### 6. Dry run

- Import into the local D1 or a disposable D1.
- Run the validation and monthly reconciliation suites.
- Fix mapping issues.
- Repeat until stable.
- Final local proof: `npm run migrate:v2-dry-run -- --reset`.

### 7. Cutover

- Announce a freeze window.
- Stop writes to v2.
- Take a final snapshot.
- Run the final import.
- Run validation.
- Verify authentication and critical flows.
- Point `app.celikquran.com` to v3.
- Leave `cqms.net` as-is; lockdown is handled manually outside this project.

### 8. Post-cutover

- Monitor errors and data quality.
- Reconcile the first full month.
- Monitor D1 size and query performance.
- Confirm the owner has handled `cqms.net` access externally.
- Retire v2 credentials that are no longer needed.

---

## Financial validation

Do not proceed if:

- Invoice totals do not match.
- Payment totals do not match.
- Credit balances cannot be explained.
- A student has an invoice with no identifiable package.
- A receipt points to a missing invoice.
- A payout cannot be attributed to a teacher.

Unexplained differences must be recorded as explicit migration adjustments,
not hidden.

---

## Implemented runbook (local)

The local dry run is one command:

```bash
npm run migrate:v2-dry-run -- --reset
```

It removes the local Miniflare D1 store, reapplies every Drizzle migration, then
runs:

1. `npm run migrate:v2-profile`
2. `npm run migrate:v2-teachers`
3. `npm run migrate:v2-students`
4. `npm run migrate:v2-staff`
5. `npm run migrate:v2-transactions`
6. `npm run migrate:v2-validate`
7. `npm run migrate:v2-reconcile`

Without `--reset`, the same command runs idempotently on top of the current
local database. Add `--remote` to the individual migration scripts when the
production D1 resources exist.

### Local reconciliation result (2026-12-04)

| Data | v2 source | v3 migrated | Note |
|---|---:|---:|---|
| Users | 1,562 | 1,562 | All legacy users have `legacy_id` |
| Teachers | 85 | 85 | 124 terms and 2,132 schedule rows |
| Students | 1,454 | 1,454 | 81 packages and 21 modules |
| Classes | 2,007 | 2,006 | 1 class references a missing student |
| Opening credit rows | 938 | 938 | Ledger balance `2,894` matches v2 |
| Lessons | 88,649 | 87,626 | 1,013 duplicate class/date rows collapsed; 10 missing student |
| Invoices | 19,663 | 19,269 | 394 duplicate student/month rows collapsed |
| Receipts → payments | 15,003 | 14,889 | 113 orphan receipts and 1 receipt on a collapsed invoice |
| Payments → receipts | 14,889 | 14,889 | Every migrated payment has a receipt |
| Payouts | 1,470 | 1,470 | 919 payout item rows |
| Cancellations | 7,960 | 7,620 | 28 orphan classes and duplicate class/date rows |
| Lesson corrections | 565 | 554 | 11 reference missing lessons |
| Tickets | 156 | 156 | |
| Ticket messages | 402 | 402 | 13 image-only messages stored as `[imej]` |
| `inform_log` | 25,684 | 0 | Explicitly out of launch scope |

Financial totals after migration, in sen:

| Check | v2 | v3 |
|---|---:|---:|
| Invoice amount | 395,889,200 | 395,889,200 |
| Payment amount | 307,137,200 | 307,137,200 |
| Receipt amount | 307,137,200 | 307,137,200 |
| Payout amount | 76,471,050 | 76,471,050 |
| Credit balance | 2,894 | 2,894 |

The validation suite has 16 hard checks and all pass:

```bash
npm run migrate:v2-validate
```

The monthly reconciler compares invoice, payment and payout totals by month:

```bash
npm run migrate:v2-reconcile
```

Result: expected v3 totals match actual v3 totals for all 56 months, including
2021. Raw source totals differ only in 2021, because duplicate v2 invoices and
one receipt on a collapsed invoice were intentionally deduplicated. The
reconciler prints those raw differences for review and fails if expected v3
does not match actual v3.

### Production migration result (2026-12-05)

The v2 load was executed against `cqms-v3-live-db`:

- 1,562 users, 85 teachers, 1,454 students
- 2,006 classes, 87,626 lessons
- 19,269 invoices, 14,889 payments and receipts
- 1,470 payouts, 7,620 cancellations, 554 corrections
- 156 tickets and 402 ticket messages

Remote validation passed all 16 hard checks. Expected and actual v3 monthly
totals matched for all 56 months. Production totals remained:

- Invoice `395,889,200` sen
- Payment and receipt `307,137,200` sen
- Payout `76,471,050` sen
- Credit balance `2,894`

### Transformation rules

- Keep the latest lesson per v2 `class_id` + `date` (985 duplicate groups).
- Keep the latest invoice per v2 `student_id` + month (292 duplicate groups).
- Resolve non-numeric v2 invoice package codes from the student's current or
  default package (366 invoices).
- Preserve the latest `student_credit` balance per student as one opening ledger
  entry.
- Convert money from RM to integer sen.
- Keep v2 IDs as `legacy_id`; tickets and related rows use deterministic UUIDs.
- Store image-only ticket messages as `[imej]` instead of embedding base64.
- Suffix duplicate receipt numbers with `#<legacy_id>` so both payments keep a
  receipt.

### Known exclusions

- `inform_log`, WhatsApp logs and broadcasts from v2 are not migrated.
- Full month-by-month credit history is not migrated; opening balances and
  future v3 ledger entries are authoritative.
- v2 payment and payout proof files are not copied to R2. The v2 file paths are
  mentioned where useful, but the files stay on the v2 archive.
- Inline base64 images in ticket messages are replaced by `[imej]`.
- Orphan rows and rows that collapse into a deduplicated parent are skipped and
  counted in the validation report.

---

## Production cutover runbook

Run this only after Cloudflare login and production resources exist.

1. **Freeze v2 writes.** Announce the cutover window. Stop v2 mutations.
2. **Snapshot v2.** Dump MySQL, record the timestamp and checksum, and store the
   dump in the approved secure location.
3. **Create production resources.** D1 (`cqms-v3-live-db`), KV
   (`cqms-v3-live-sessions`), R2 (`cqms-v3-live-files`), Queue
   (`cqms-v3-live-jobs`) and `app.celikquran.com` routing. The
   `app.celikquran.com/api/*` Worker route is managed manually because the
   GitHub Actions token has no Zone Workers Routes permission.
4. **Apply migrations.** Run the **Migrate production D1** GitHub Actions
   workflow, or `npm run db:migrate:prod`.
5. **Deploy the app.** Run the **Deploy production** GitHub Actions workflow.
   It deploys `cqms-v3-live-api` and `cqms-v3-live-web`.
6. **Migrate people.** Run teachers, students and staff scripts with
   `--remote`.
7. **Migrate transactions.** Run `npm run migrate:v2-transactions -- --remote`.
8. **Validate.** Run `npm run migrate:v2-validate -- --remote` and
   `npm run migrate:v2-reconcile -- --remote`. Stop if any hard check fails.
9. **Verify the app.** Log in as a migrated admin, teacher and student. Open a
   student, class, lesson, invoice, receipt, payout and ticket. Confirm totals
   and one monthly report.
10. **Run the final import.** Because the scripts are idempotent, rerun them from
    the final snapshot if anything changed after the first load.
11. **Switch DNS.** Point `app.celikquran.com` at v3. Leave `cqms.net` as-is.
12. **Post-cutover checks.** Watch API errors, D1 size, notification queue and
    the finance reconciliation for the first 24 hours.

Do not start the DNS switch while any validation or reconciliation check is red.

---

## Rollback

Before cutover:

- Re-run import from the snapshot.
- Drop and recreate staging.

After cutover:

- `cqms.net` remains as-is; access is managed outside this project.
- If v3 must be abandoned, restore v2 writes from the final snapshot.
- Document the decision and the data written to v3 during the gap.

Rollback must be planned and tested, not improvised.

---

## Archive after cutover — deferred

1. Import all history into D1.
2. Keep full history live at launch.
3. Monitor D1 capacity.
4. Deliver the archive feature post-launch.
5. Then apply the 12-month window and verify manifests.

---

## Open decisions

- Whether `payments` and `receipts` are separate.
- How to reconstruct credit ledger entries when history is incomplete.
- Whether to preserve all log tables or only business-critical events.
- Cutover date and freeze window.
- Who signs off financial reconciliation.
- D1 capacity headroom until the archive is delivered.
- Archive format, browsing and restore process, post-launch.
