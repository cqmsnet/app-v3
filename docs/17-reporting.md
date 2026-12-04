# 17 — Reporting

**Status:** Implemented locally — M8 complete
**Last updated:** 2026-12-04

Implementation references:
[`26-reports.md`](./26-reports.md),
[`39-reports-exports-tickets.md`](./39-reports-exports-tickets.md).

---

## Purpose

Give operations and finance a reliable view of the business without exporting
raw data.

Reports must respect permissions and scopes.

---

## Dashboard

Proposed KPIs:

- Active students
- New students this month
- Lessons this month
- Attendance rate
- Cancelled classes
- Credit granted and used
- Invoices issued
- Amount collected
- Outstanding amount
- Manual payouts recorded
- Pending approvals
- Failed notifications

Each KPI shows the period and the data source.

---

## Operational reports

- Student list by status, teacher, package and mode
- Teacher list and activity
- Class list and schedule
- Lesson history by student, teacher or class
- Attendance and cancellation report
- Missing lesson score report
- Module and page progress
- Student 360 view

---

## Finance reports

- Invoices by month
- Paid, partial and unpaid invoices
- Receipts by month
- Collections by method
- Outstanding balance
- Failed or pending Billplz payments
- Manual payment proofs awaiting review
- Manual payouts by month and teacher
- Payout approval status

---

## Credit reports

- Credit granted
- Credit used
- Credit burned
- Credit carried forward
- Calculated balance
- Ledger reconciliation

---

## Archive-aware reporting — deferred

Archive reporting is post-launch. At launch, all history is in D1.

When the archive is delivered, reports spanning more than 12 months will:

- Show live data for the current window.
- Show archived data from the archive store, subject to the chosen format.
- Clearly label archived data.
- Prevent editing archived records.
- Show the archive manifest reference.
- Restrict archive reporting to `archives.browse`.
- Audit every archive export.

See [`13-archiving-retention.md`](./13-archiving-retention.md).

---

## Exports

- CSV export for operational and finance reports.
- Exports require explicit permission.
- Large exports are generated asynchronously and stored in R2.
- Export files expire after a short period.
- Every export is audited.

---

## Permissions

| Report | Permission |
|---|---|
| Operational | `reports.view` |
| Finance | `reports.finance` |
| Audit | `audit.view` |
| Archive | `archives.view` and `archives.browse` (post-launch) |

Row-level scope still applies. A teacher sees their own students, not all
students.

---

## Data freshness

- State whether a report is live or cached.
- Show the last refreshed timestamp.
- Long-running reports should not block the UI.
- Do not mix live and archived data without a clear label.

---

## Open decisions

- Reporting engine: SQL views, application queries, or a separate analytics
  layer.
- Whether archived reports are available to non-Super-Admin users (post-launch).
- Export retention period.
- Scheduled report delivery.
- Which KPIs are required for launch.
- D1 query performance as history grows before the archive is delivered.
