# 35 — Invoice List and Detail

**Status:** Implemented locally — M5-02 complete
**Last updated:** 2026-12-04
**Source:** invoice list, invoice lines, payments and void flow

---

## Scope

M5-02 adds:

- Invoice list summary with invoiced, paid and outstanding totals
- Paid and outstanding amounts per invoice
- Invoice detail screen
- Invoice line display
- Payment history placeholder
- Void invoice action with mandatory reason
- Links from the invoice list and Student 360
- Invoice detail API including payments

Payments, receipts and Billplz remain M5-03 onward.

---

## API

```text
GET  /api/v1/invoices
GET  /api/v1/invoices/:uuid
POST /api/v1/invoices/:uuid/void
```

List response now includes:

```json
{
  "summary": {
    "total": 1,
    "unpaid": 1,
    "partial": 0,
    "paid": 0,
    "void": 0,
    "totalAmountSen": 5000,
    "paidSen": 0,
    "outstandingSen": 5000
  }
}
```

Each invoice row includes:

- `paidSen`
- `outstandingSen`

Detail adds:

- invoice lines
- payments
- paid and outstanding amounts
- void trace

---

## Void rules

- Requires a reason.
- Invoice is not deleted.
- `voided_at` and `void_reason` are recorded.
- Already-void invoices are rejected.
- Paid invoices cannot be voided from this screen.
- Outstanding becomes zero after voiding.

---

## UI

- `/invoices` — list, monthly generation, summary cards, filters and View action
- `/invoices/:uuid` — invoice detail, lines, payments and void action
- Student 360 invoice rows link to invoice detail

Summary cards:

- Invoices
- Invoiced
- Paid
- Outstanding

Void panel:

- Hidden for paid invoices
- Shows the existing void reason for void invoices
- Requires a reason before the action is enabled

---

## Verification

Verified locally with a temporary package and student:

```text
Invoice amount: RM 50.00
Status: unpaid
Paid: RM 0.00
Outstanding: RM 50.00
```

Verified:

- List summary totals
- Row paid and outstanding amounts
- Invoice detail
- Package line
- Empty payment history
- Void action with reason
- Void trace and zero outstanding
- Second invoice voided from the UI
- List and detail navigation
- Browser console: zero errors

Temporary package, student and invoices were removed.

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
- Reconciliation and exception queue (M5-07)
- Finance reports (M5-08)
- Due-date policy
- Invoice edit and correction rules
- Payment allocation and overpayment policy

---

## Known gaps

- Payments are read-only and empty until M5-03.
- The list summary counts ignore void invoices for amount totals.
- Voiding a partially paid invoice is allowed; refund policy is not implemented.
- Due date remains empty.
- No audit-log row is written for voiding yet.
