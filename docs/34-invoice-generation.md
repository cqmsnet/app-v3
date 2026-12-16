# 34 — Monthly Invoice Generation

**Status:** Implemented locally — M5-01 complete
**Last updated:** 2026-12-04
**Source:** packages, active students, credit carry-forward and invoice schema

---

## Scope

M5-01 adds:

- Monthly invoice generation for active students
- Idempotency per student and month
- Package snapshot on the invoice
- Carry-forward credit snapshot
- Invoice lines
- Basic invoice list and detail API
- `/invoices` generation screen and invoice list

Payment, receipts, Billplz and reconciliation remain later M5 items.

---

## Automatic invoice on registration and package edit

- Creating a student (with a current or default package) automatically creates
  one invoice for the current month in `Asia/Kuala_Lumpur` and queues the
  `invoice.issued` notification. The same idempotency rule applies: if an
  invoice already exists for that student and month it is skipped.
- Updating a student with package fields also runs the current-month check, so
  assigning a package from the edit form generates the first invoice without a
  manual **Generate Invoice** run.
- Inactive students and students without a package are skipped.
- `GET /api/v1/invoices?studentUuid=…` returns `studentName` even when the
  student has no invoices, so the filtered invoice page always names the
  student.

## Generation rules

For a selected `periodMonth`:

1. Load active students, optionally limited to selected UUIDs.
2. Use `currentPackageId`, then `defaultPackageId`.
3. Skip students without a package.
4. Skip students who already have an invoice for the month.
5. Read positive carry-forward credit for the month from the credit ledger.
6. Create the invoice with:
   - package ID and code snapshot
   - package price in sen
   - carry-forward credit snapshot
   - status `unpaid`, or `paid` when the amount is zero
   - issue timestamp
7. Create invoice lines:
   - `package` line for the package price
   - `carry_forward` line for non-zero carry-forward credit, amount 0

Due date is currently `NULL` because the due-date policy is still an open
decision.

---

## API

```text
POST /api/v1/invoices/generate
GET  /api/v1/invoices
GET  /api/v1/invoices/:uuid
```

Generate body:

```json
{
  "periodMonth": "2027-02",
  "studentUuids": ["optional"]
}
```

Generate response:

```json
{
  "periodMonth": "2027-02",
  "totalStudents": 1,
  "generated": 1,
  "skippedExisting": 0,
  "skippedNoPackage": 0,
  "totalAmountSen": 12300,
  "totalCarryforwardCredit": 4
}
```

List filters:

- `periodMonth`
- `status`
- `studentUuid`
- `q`
- `page`, `perPage`

---

## UI

`/invoices` now provides:

- Month selector
- **Generate invoices** action
- Generation result summary
- Invoice list for the selected month
- Search and status filters
- Pagination

The invoice list is read-only in M5-01. Detail actions, payments and voiding
arrive in later M5 milestones.

---

## Verification

Verified locally with a temporary package, student and carry-forward:

```text
Package price: RM 123.00
Package credit: 4
Carry-forward: 4 credit
Invoice amount: RM 123.00
Invoice status: unpaid
```

Verified:

- Invoice generation
- Package snapshot
- Carry-forward credit snapshot
- Package and carry-forward invoice lines
- Re-running generation skipped the existing invoice
- Invoice list
- Invoice detail with lines
- `/invoices` page rendering
- Month filter and invoice row display
- Browser console: zero errors

Temporary package, student, invoice, lines and ledger entries were removed.

Checks:

```bash
npm run typecheck
npm test
npm run build
```

All pass.

---

## Pending

- Manual payment and proof upload (M5-03)
- Receipts (M5-04)
- Billplz bill creation and webhook (M5-05, M5-06)
- Payment reconciliation (M5-07)
- Finance reports (M5-08)
- Due-date policy
- Invoice correction policy
- Scheduled generation job
- Notification on invoice issue

---

## Known gaps

- Due date is not set.
- Invoice generation does not send notifications.
- Invoice generation is a manual action, not a scheduled job.
- The list/detail API exists, but the detail screen and actions are M5-02.
- Payments and outstanding balances are not shown yet.
