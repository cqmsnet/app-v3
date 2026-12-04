# 39 — Reports, Exports and Tickets

**Status:** Implemented locally — M8 complete
**Last updated:** 2026-12-04
**Source:** operational and finance data, audit log, ticket schema

---

## M8-01 — Dashboard KPIs

`GET /api/v1/reports/dashboard?periodMonth=YYYY-MM`

Returns:

- Active students and new students this month
- Lessons, attendance and attendance rate
- Cancellations
- Credit granted, used, burned, carried and adjusted
- Invoices issued and amount
- Collected and outstanding
- Payouts recorded and pending approvals
- Notification pending and failed counts
- Data-health counts

The dashboard now shows live student, lesson, collection and outstanding KPIs
plus an operational KPI strip and expanded data-health rows.

---

## M8-02 — Operational reports

`GET /api/v1/reports/operations?periodMonth=YYYY-MM`

Includes:

- People and class summary
- Lesson, attendance, grade and credit totals
- Teacher activity and last lesson date
- Student distribution by package
- Cancellation counts by source and status
- Active classes without a lesson in the month (missing-score candidates)

UI: `/reports/operations`

---

## M8-03 — Finance reports

`GET /api/v1/reports/finance?periodMonth=YYYY-MM`

Extended with:

- Payout status counts and amounts
- Pending payout amount
- Credit granted, used, burned, carried and adjusted
- Existing invoice, collection, receipt and outstanding totals

UI: `/reports/finance`

---

## M8-04 — CSV exports

```text
GET /api/v1/reports/operations/export?periodMonth=YYYY-MM
GET /api/v1/reports/finance/export?periodMonth=YYYY-MM
```

- CSV is generated from live report data.
- Export actions are shown on the operational and finance report screens.
- Each export writes an `audit_log` row with `action = report.export`.
- CSV escaping handles commas, quotes and newlines.
- Exports are synchronous because the current data volume is small.

---

## M8-05 — Support tickets

```text
GET   /api/v1/tickets
GET   /api/v1/tickets/:uuid
POST  /api/v1/tickets
PATCH /api/v1/tickets/:uuid
POST  /api/v1/tickets/:uuid/messages
```

Fields:

- Status: `open`, `wip`, `donefix`, `nofix`, `expired`
- Department: admin, sales, finance, tech
- Category and description
- Tags 1–3
- Open date and period month
- Assigned user and closed user
- Elapsed days
- Messages with internal/public flag

UI:

- `/help` — ticket list, filters and create form
- `/help/:uuid` — detail, status/department/category update and message thread

---

## M8-06 — Operations health dashboard

`GET /api/v1/reports/operations-health?periodMonth=YYYY-MM`

Shows:

- Data-health checks
- Pending and failed notifications
- Recent failed notifications
- Unpaid and partial invoices with amounts
- Pending and failed payments
- Pending payout approvals

UI: `/reports/operations-health`

---

## Navigation

Added system navigation:

- Operational reports
- Operations health
- Help desk

Finance navigation already includes finance reports and payment reconciliation.

---

## Verification

Verified locally:

- Dashboard KPI endpoint and live dashboard cards
- Operational report summary and tables
- Operations health data
- Extended finance report with payouts and credits
- Operations and finance CSV exports
- Export audit rows
- Ticket create, list, detail, status update and internal message
- Dashboard, Operational report, Operations health, Finance report and Help desk UI
- Browser console: zero errors

Temporary ticket, messages, audit rows and test admin were removed.

Checks:

```bash
npm run typecheck
npm test
npm run build
```

All pass.

---

## Pending

- Permission-specific report access (`reports.view`, `reports.finance`)
- Row-level teacher and student scoping
- Asynchronous large exports to R2
- Scheduled reports
- Ticket assignment notifications
- Ticket SLA reporting
- Archive-aware reporting (post-launch)

---

## Known gaps

- Reports are live queries, not cached snapshots.
- CSV exports are synchronous and not stored in R2.
- Export audit rows record the action but not file size or checksum.
- Missing-score candidates are limited to 100 in the UI response.
- Tickets are Operations Admin only; support-role scoping is not built.
- Ticket message notifications are not sent.
