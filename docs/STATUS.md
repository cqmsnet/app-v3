# STATUS

**Last updated:** 2026-12-05
**Current phase:** M11 — Hardening and launch
**Current item:** Production UAT
**Status:** Production data migration complete and validated; UAT and hardening remain

This is the live dashboard. Read it first. Update it last.

---

## Current focus

| Field | Value |
|---|---|
| Phase | M11 — Hardening and launch |
| Active item | Production UAT |
| Owner | — |
| Blocked by | None |
| Next action | Verify login, students, lessons, invoices, payments, payouts and reports on the live app |
| Recent win | Production v2 data migration passed all 16 checks and monthly reconciliation |

---

## Next 3

1. **UAT** Verify login and the main operational and finance flows on `app.celikquran.com`.
2. **M11-01** Security review and fixes.
3. **M11-03** Backup and disaster-recovery test.

---

## Blocked

| ID | Item | Waiting for |
|---|---|---|
| D-29 | D1 capacity | Monitoring plan until archive is delivered |
| — | BayarCash FPX go-live | Sandbox/production PAT, Portal Key and API Secret Key |

Full list: [`19-open-decisions.md`](./19-open-decisions.md).

---

## Done this week

- Auto-generate the current-month invoice when registering a student with a
  package or assigning a package from the student edit form; show the filtered
  student's name on the invoice page even when no invoices exist; sort teacher
  options A–Z by name on the student form (local, pending owner review).
- Added a Year filter to the Receipts list and public signed receipt links
  (`/r/<token>`) with one-page PDF download, copy/open/WhatsApp sharing from
  the invoice receipt modal and receipt detail page (local, pending owner
  review).
- Redesigned the payment receipt as a single-page A4 document matching the
  company letterhead, with CIMB bank details and a one-page PDF export
  (local, pending owner review).
- Replaced Billplz with BayarCash FPX for new online payments: payment intent
  service, transaction callback with checksum verification, signed student
  payment links and the public `/pay/<token>` page (local, pending BayarCash
  credentials and owner approval).
- Created `cqms-v3-live-db`, `cqms-v3-live-sessions`, `cqms-v3-live-files`, `cqms-v3-live-jobs` and `cqms-v3-live-jobs-dlq`.
- Created the `cqms-v3-live-web` Pages project.
- Applied all D1 migrations to the production database.
- Deployed `cqms-v3-live-api` and verified `/api/v1/health`.
- Deployed `cqms-v3-live-web` and verified SPA routing.
- Added GitHub Actions production deploy and manual D1 migration workflows.
- Verified the GitHub Actions **Deploy production** run succeeds for API and web.
- Activated `app.celikquran.com` on Pages and verified the API route.
- Migrated 1,562 users, 85 teachers, 1,454 students, 2,006 classes, 87,626 lessons, 19,269 invoices, 14,889 payments and receipts, 1,470 payouts, 7,620 cancellations, 554 corrections, 156 tickets and 402 ticket messages to production.
- Remote validation passed all 16 hard checks.
- Remote monthly reconciliation passed for all 56 months.
- Fixed production login by lowering PBKDF2 to the Workers 100,000-iteration limit.
- Verified production login and session creation with a temporary Super Admin account.
- Profiled the v2 MySQL source and recorded counts, duplicates, orphans and financial totals.
- Implemented the repeatable v2 migration scripts for people, staff, transactions and reference data.
- Migrated 1,562 users, 85 teachers, 1,454 students, 2,006 classes, 87,626 lessons, 19,269 invoices, 14,889 payments, 14,889 receipts, 1,470 payouts, 7,620 cancellations, 554 corrections, 156 tickets and 402 ticket messages locally.
- Added the validation suite with 16 hard checks; all pass locally.
- Added monthly invoice, payment and payout reconciliation; expected and actual v3 totals match for all 56 months.
- Added a one-command reset-and-dry-run flow with `npm run migrate:v2-dry-run -- --reset`.
- Documented cutover, rollback, exclusions and the local reconciliation result in `docs/14-migration-cutover.md`.
- Fixed ticket-message idempotency with a unique UUID index and preserved image-only messages as `[imej]`.
- Created the v3 documentation baseline in `docs/`.
- Moved the v3 domain to `app.celikquran.com`; `cqms.net` stays as-is.
- Settled email + password login and no MFA for launch.
- Settled dual-mode auth: web HttpOnly cookie, iOS opaque bearer tokens.
- Settled session/token lifetimes and first-party iOS token endpoint.
- Settled PBKDF2-HMAC-SHA-256 password hashing.
- Settled legacy bcrypt verify-and-rehash on login.
- Created the static UI mockup: login, Super Admin dashboard, student dashboard, class reports and lesson score form.
- Updated mockup messages to Bahasa Melayu by default while keeping input labels, buttons and column headers in English.
- Kept page titles aligned with sidebar navigation in English.
- Locked the UI baseline in `docs/21-ui-design.md`.
- Scaffolded the npm monorepo: web, API, domain, shared and database packages.
- Ported the locked UI tokens and app shell into the React SPA.
- Added the 35-table Drizzle schema and generated the initial D1 migration.
- Applied the migration locally; API health now verifies the D1 binding.
- Added Hono API foundation with request IDs, validation, error envelope and health/meta routes.
- Added the GitHub Actions CI workflow and domain money tests.
- Added web email/password login with HttpOnly session cookies.
- Added PBKDF2 hashing and one-time legacy bcrypt rehash on login.
- Migrated `robotys@gmail.com` from v2 as a Super Admin.
- Added the single-user v2 migration utility.
- Implemented the Teachers module: list, detail, create, edit, status, terms and schedule.
- Added teacher invite and accept-invite password setup.
- Migrated all 85 v2 teachers, bank details, 123 terms and 2,132 schedule slots.
- Verified teacher API create, update, status, schedule and invite flow locally.
- Implemented Students module: list, create, edit, status and Student 360.
- Migrated 1,454 students, 81 packages, 21 modules, 2,006 classes and 938 opening credit balances.
- Verified student API list, options, detail, create, update and status locally.
- Implemented the Classes module: directory, create, detail, transfer and end.
- Added class remarks and transfer-link fields, plus Student 360 class links.
- Verified class API list, options, create, transfer and end locally.
- Cleaned temporary class test users, students and classes.
- Implemented class scheduling: assign student, block/unblock slot and remove assignment.
- Added schedule conflict checks for teacher, student, blocked slot and active class.
- Added weekly schedule display to class detail and enriched teacher schedule rows.
- Cleared weekly slots when a class is transferred or ended.
- Smoke-tested the schedule UI in the browser with zero console errors.
- Added the people and class report API and `/reports` screen.
- Added live dashboard counts for students, teachers, classes and booked slots.
- Added data-health checks, teacher workload and unscheduled class reporting.
- Made the topbar title and breadcrumb follow the active navigation item.
- Added the lesson list, detail, create and correction API.
- Added lesson date, time, page-range, duplicate and active-class validation.
- Added today's classes API with Malaysia day calculation and scored/pending status.
- Added the `/lessons` today view with summary, filters and score progress.
- Added lesson prefill and class-options API endpoints.
- Added `/lesson-score` with schedule prefill, checklist, grade and correction flow.
- Linked Today's Classes to the score form.
- Added cancellation and reschedule records with follow-up and replacement display.
- Added correction requests, approve/reject review and correction history.
- Added lesson history, summary totals and lesson detail.
- Added Lesson history and Corrections navigation.
- Added package management API and UI.
- Added append-only credit ledger with idempotent entries and reversal.
- Added monthly grants, carry-forward, manual adjustment and burn.
- Added credit reconciliation and lesson credit integration.
- Added Credits and Credit reconciliation navigation.
- Added monthly invoice generation with package and carry-forward snapshots.
- Added invoice list/detail API and the `/invoices` generation screen.
- Added invoice summary totals, paid/outstanding amounts and invoice detail.
- Added invoice void action with mandatory reason.
- Added manual payments, proof upload and invoice status updates.
- Added automatic receipts with list/detail and void.
- Added Billplz bill creation and signed webhook processing.
- Added payment reconciliation and finance reports.
- Added manual payout records, items and draft editing.
- Added payout submit, approve, mark-paid and void workflow.
- Added payout proof upload and attachment.
- Added payout reports and teacher self-view.
- Added WhatsApp provider adapter, queue consumer and webhook.
- Added notification templates, delivery logs, retry and triggers.
- Added broadcast preview, consent/opt-out and delivery counts.
- Added live dashboard KPIs and expanded data health.
- Added operational reports, operations health and finance report extensions.
- Added audited operational and finance CSV exports.
- Added support ticket list, detail, status workflow and messages.
- Settled Drizzle as the ORM.
- Deferred archive, retention and archive browsing to post-launch.
- Marked `cqms.net` access as outside project scope.
- Recorded settled decisions, scope, architecture and open questions.
- Defined roadmap and progress-tracking conventions.

---

## Progress

| Phase | Done | Total |
|---|---:|---:|
| F0 Foundation | 4 | 8 |
| M1 Access and administration | 0 | 6 |
| M2 People, classes and schedules | 6 | 6 |
| M3 Lessons | 7 | 7 |
| M4 Packages and credits | 6 | 6 |
| M5 Invoices, receipts and payments | 8 | 8 |
| M6 Manual payouts | 5 | 5 |
| M7 WhatsApp and notifications | 5 | 5 |
| M8 Reports and tickets | 6 | 6 |
| M9 Migration and cutover | 7 | 7 |
| M11 Hardening and launch | 0 | 6 |

Deferred: Archive and retention (M10) — 0 / 6.

Progress is counted by completed deliverables, not estimated percentages.
M9 is complete and validated locally; the production deployment and remote
migration remain KIV until Cloudflare access is available.

---

## Decisions needed this phase

1. Payout approval workflow.
2. Billplz and WhatsApp provider details.
3. D1 capacity monitoring plan until the archive is delivered.

---

## Rules for updating this file

- Keep it to one screen.
- Exactly one active item at a time.
- Move completed items to **Done this week**.
- Add blockers with the decision ID from `19-open-decisions.md`.
- Update the progress table when a roadmap deliverable is complete.
- Do not mark an item done until it is deployed and the intended user has used it.
- Do not commit, push or deploy unless the project owner explicitly instructs it.
