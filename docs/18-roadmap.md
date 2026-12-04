# 18 — Roadmap

**Status:** Settled sequencing, proposed deliverables
**Last updated:** 2026-12-04

Progress is tracked in [`STATUS.md`](./STATUS.md). This roadmap is the stable
plan: it changes only when scope or sequencing changes.

---

## Tracking rules

- One deliverable has one ID.
- One active deliverable at a time.
- A deliverable is done only when deployed and used.
- Money and credit deliverables require a second validation against real data.
- Each deliverable has acceptance criteria.
- Dependencies are explicit.

Definition of Done:

- [ ] Code reviewed and merged
- [ ] Tests pass
- [ ] Deployed to staging
- [ ] Used by the intended user
- [ ] Documentation updated
- [ ] `STATUS.md` updated
- [ ] For money or credit: totals verified

---

## F0 — Foundation

**Goal:** A deployable, testable base with schema, environments and core
conventions.

**Depends on:** none

- [x] **F0-00** Documentation baseline
- [ ] **F0-01** Cloudflare environments and resources
  - dev, staging, production
  - D1, KV, R2, Queues, Cron
  - `app.celikquran.com` DNS and routing
  - `cqms.net` access remains external and is not managed by v3
  - Wrangler config scaffolded; real resource IDs and DNS are pending
- [x] **F0-02** Repository scaffold
  - `apps/web`, `apps/api`, `packages/domain`, `packages/db`, `packages/shared`
  - Locked UI tokens and app shell ported from `docs/21-ui-design.md`
- [x] **F0-03** Schema and migrations
  - 35 tables covering identity, access, people, classes, lessons, credits, billing, payouts
  - Initial D1 migration generated and applied locally
- [x] **F0-04** API foundation
  - Hono routing, Zod validation, error envelope, request ID, health check
  - Health check verifies the D1 binding
- [ ] **F0-05** CI/CD and environment configuration
  - CI workflow added
  - preview and production deployment still pending
- [ ] **F0-06** Audit and idempotency foundation
  - audit and idempotency tables plus helpers added
  - request middleware still pending
- [ ] **F0-07** Seed and reference data
  - packages, modules, permissions, settings

**Exit criteria:** staging deploys, migrations run from empty, health check
passes, and a seeded login can be created.

---

## M1 — Access and Administration

**Goal:** Secure login and granular User Access Control.

**Depends on:** F0

- [ ] **M1-01** Authentication foundation
  - [x] web email/password login and HttpOnly session
  - [x] PBKDF2 password hashing and legacy rehash path
  - [x] `auth_sessions` model
  - [ ] device listing UI
  - [ ] iOS bearer token adapter contract
  - [x] session TTL for Super Admin
  - [x] logout and revocation
  - [x] teacher invite and accept-invite password setup
- [ ] **M1-02** Permission model and enforcement
- [ ] **M1-03** User, role and permission management UI
- [ ] **M1-04** System settings
- [ ] **M1-05** Audit log viewer
- [ ] **M1-06** Access-control tests and hardening

**Exit criteria:** Super Admin can create a user, grant one area, and verify
that the user can access only that area.

---

## M2 — People, Classes and Schedules

**Goal:** Manage students, teachers, classes and availability.

**Depends on:** M1

- [x] **M2-01** Students: list, create, edit, status
- [x] **M2-02** Teachers: list, create, edit, status
- [x] **M2-03** Classes: assign, transfer, end
  - Class directory, create, detail, transfer and end implemented
  - 2,006 v2 classes migrated
- [x] **M2-04** Schedules and 30-minute slots
  - Teacher availability and blocked slots implemented
  - Booked class schedules imported
  - Class assignment, conflict checks and class schedule view implemented
- [x] **M2-05** Student 360 view
- [x] **M2-06** People and class reports
  - Live operational dashboard
  - Student, teacher and class distributions
  - Teacher workload, unscheduled classes and data-health checks

**Exit criteria:** Operations can onboard a student, assign a teacher, and
maintain a conflict-free schedule.

---

## M3 — Lessons

**Goal:** Fast, reliable lesson scoring and attendance.

**Depends on:** M2

- [x] **M3-01** Lesson data model and API
  - Lesson list, detail, create and correction API
  - Date, time, page-range, duplicate and active-class validation
- [x] **M3-02** Today's classes view
  - Daily schedule, scored/pending status, teacher filter and score progress
- [x] **M3-03** Lesson score form with prefill
  - Class/date selection, schedule prefill, checklist, grade and correction flow
- [x] **M3-04** Attendance, absence and cancellation
  - Attendance in the score form, cancellation records, follow-up and status
- [x] **M3-05** Reschedule flow
  - New date and time, replacement class on the new date and cancellation link
- [x] **M3-06** Correction request and approval
  - Proposed changes, pending review, approve/reject and lesson correction trace
- [x] **M3-07** Lesson history and reports
  - Filtered history, summary totals, lesson detail and correction history

**Exit criteria:** A teacher submits a complete lesson score in under 60 seconds
and the record appears correctly in the student history.

---

## M4 — Packages and Credits

**Goal:** Correct, auditable credit accounting.

**Depends on:** M3

- [x] **M4-01** Package management
  - Package list, create, edit and status management
- [x] **M4-02** Append-only credit ledger service
  - Ledger list, account balance, idempotent entries and reversal
- [x] **M4-03** Monthly credit grant
  - Idempotent monthly grant for active students
- [x] **M4-04** Carry-forward
  - Zero-sum carry-forward transfer between months
- [x] **M4-05** Manual adjustment and burn
  - Adjustment, burn and compensating reversal entries
- [x] **M4-06** Credit reconciliation report
  - Ledger totals, lesson credit check and monthly reconciliation

**Exit criteria:** Credit balance can be reconstructed entirely from the
ledger, and a re-run of the monthly grant does not duplicate entries.

---

## M5 — Invoices, Receipts and Payments

**Goal:** Complete the monthly billing and collection cycle.

**Depends on:** M4

- [x] **M5-01** Monthly invoice generation
  - Idempotent monthly generation, package snapshot, carry-forward snapshot and invoice lines
- [x] **M5-02** Invoice list and detail
  - Summary totals, paid/outstanding amounts, detail, lines, payments and void action
- [x] **M5-03** Manual payment and proof upload
  - Manual payments, overpayment guard, proof upload, payment list and invoice status update
- [x] **M5-04** Receipts
  - Automatic receipt issue, receipt list/detail and void
- [x] **M5-05** Billplz bill creation
  - Bill creation, pending payment record and bill URL
- [x] **M5-06** Billplz webhook verification
  - X-Signature verification, amount check, idempotent payment completion and receipt
- [x] **M5-07** Reconciliation and exception queue
  - Invoiced, paid, outstanding, method totals and pending/failed exceptions
- [x] **M5-08** Finance reports
  - Monthly invoice, collection, receipt and outstanding report

**Exit criteria:** Finance can issue invoices, collect full and partial
payments, reconcile them, and explain every outstanding balance.

---

## M6 — Manual Payouts

**Goal:** Record manual teacher payments with evidence and approval.

**Depends on:** M5

- [x] **M6-01** Manual payout records
  - Payout records, optional items, draft edit and directory
- [x] **M6-02** Approval workflow
  - Submit, approve, mark paid and void with status guards
- [x] **M6-03** Payout proof upload
  - Payout proof upload and attachment
- [x] **M6-04** Payout reports
  - Monthly totals, by-teacher report, pending approvals and lesson reference totals
- [x] **M6-05** Teacher self-view, if required
  - Teacher self-view API and `/my-payouts` screen

**Exit criteria:** Finance records a payout for a teacher and month, the payout
is approved, proof is attached, and the report reconciles.

---

## M7 — WhatsApp and Notifications

**Goal:** Reliable transactional and broadcast messaging.

**Depends on:** M1, M5

- [x] **M7-01** Provider integration
  - Mock and Meta Cloud API adapter, queue consumer and delivery webhook
- [x] **M7-02** Template catalogue
  - Seeded bilingual templates, create and edit
- [x] **M7-03** Queue, retry and delivery logs
  - Idempotency, backoff, permanent failure, retry and delivery log
- [x] **M7-04** Invoice, payment and lesson notification triggers
  - Invoice, payment, lesson, cancellation and payout triggers
- [x] **M7-05** Broadcasts and consent/opt-out
  - Audience preview, opt-out, broadcast queue and delivery counts

**Exit criteria:** A queued notification is delivered, retried on failure, and
fully logged without duplicate sends.

---

## M8 — Reports and Tickets

**Goal:** Give operations and finance a reliable view and a support channel.

**Depends on:** M5, M6

- [x] **M8-01** Dashboard KPIs
  - Live student, lesson, finance, credit, payout and notification KPIs
- [x] **M8-02** Operational reports
  - Teacher activity, attendance, cancellations, packages and missing scores
- [x] **M8-03** Finance reports
  - Invoice, collection, receipt, payout and credit totals
- [x] **M8-04** CSV exports
  - Operational and finance CSV exports with audit rows
- [x] **M8-05** Support tickets
  - Ticket list, detail, status, department and message thread
- [x] **M8-06** Operations health dashboard
  - Data health, notification failures, finance exceptions and pending approvals

**Exit criteria:** A monthly management review can be completed without raw
database access.

---

## M9 — Migration and Cutover

**Goal:** Move all v2 data into v3 and switch the system of record.

**Depends on:** M1–M8

- [x] **M9-01** Extract and profile v2 data
  - Source counts, duplicates, orphans and financial totals recorded
- [x] **M9-02** Mapping and transformation rules
  - Dedupe, legacy IDs, sen conversion, status mapping and package fallback
- [x] **M9-03** Load reference data and people
  - 1,562 users, 85 teachers, 1,454 students, 2,006 classes, 81 packages, 21 modules
- [x] **M9-04** Load transactional data
  - 87,626 lessons, 19,269 invoices, 14,889 payments, 14,889 receipts, 1,470 payouts
  - 7,620 cancellations, 554 corrections, 156 tickets, 402 ticket messages
- [x] **M9-05** Validation suite
  - 16 hard checks: users, counts, financial totals, receipts, orphans and duplicates
- [x] **M9-06** Full dry run and reconciliation
  - `npm run migrate:v2-dry-run -- --reset` passes from an empty local D1
  - Expected and actual v3 monthly invoice, payment and payout totals match for all 56 months
- [x] **M9-07** Cutover and rollback plan
  - Production cutover and rollback runbook documented in `14-migration-cutover.md`
  - `app.celikquran.com` becomes v3
  - `cqms.net` remains as-is; access is handled externally

**Status:** Complete and validated locally. Production resources are created and
the first API/Pages deployment is live. DNS, GitHub environment secrets and the
remote data migration remain before cutover.

**Exit criteria:** v3 reports match v2 for a complete month and the cutover has
a tested rollback.

---

## Deferred — Archive and Retention (post-launch)

**Status:** KIV. Not part of launch.

**Goal:** Keep D1 within the 12-month window with verified archives and a
read-only Super Admin browser.

**Depends on:** Launch complete

- [ ] **M10-01** Archive manifest and schema
- [ ] **M10-02** Monthly export and archive load
- [ ] **M10-03** Verification and checksums
- [ ] **M10-04** Deletion and retention policy
- [ ] **M10-05** Restore tool and runbook
- [ ] **M10-06** Super Admin archive browser

**Exit criteria:** A closed month is archived, verified, browsable by Super
Admin, deleted from live D1, and restored successfully into staging.

At launch, all history remains in D1 and D1 capacity is monitored.

---

## M11 — Hardening and Launch

**Goal:** Production readiness.

**Depends on:** M9

- [ ] **M11-01** Security review and fixes
- [ ] **M11-02** Performance and load verification
- [ ] **M11-03** Backup and disaster-recovery test
- [ ] **M11-04** User acceptance testing
- [ ] **M11-05** Production launch
- [ ] **M11-06** Post-launch monitoring and cleanup

**Exit criteria:** Production is live, monitored, backed up, and the old system
is read-only.
