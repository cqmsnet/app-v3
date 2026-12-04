# 33 — Packages and Credits

**Status:** Implemented locally — M4 complete
**Last updated:** 2026-12-04
**Source:** package schema, credit ledger, lesson credit integration and v2 migration opening balances

---

## Scope

M4 covers:

- M4-01 Package management
- M4-02 Append-only credit ledger service
- M4-03 Monthly credit grant
- M4-04 Carry-forward
- M4-05 Manual adjustment, burn and reversal
- M4-06 Credit reconciliation report
- Lesson credit deduction and correction integration

---

## Packages

### API

```text
GET   /api/v1/packages
GET   /api/v1/packages/:code
POST  /api/v1/packages
PATCH /api/v1/packages/:code
```

List filters:

- `q`
- `mode` — `kbo`, `kbi`, `kbb`
- `status` — `active`, `inactive`, `archived`
- `page`, `perPage`

Rules:

- Package code is unique and stable.
- Code cannot be changed after creation.
- Price is stored as integer sen.
- Package changes do not alter historical invoices or ledger entries.
- Archived packages remain readable.

### UI

- `/packages` — package directory
- `/packages/new` — create package
- `/packages/:code/edit` — edit package

---

## Credit ledger

The ledger is append-only. No entry is updated or deleted.

```text
balance = SUM(delta)
```

Reasons:

- `monthly_grant`
- `lesson_attended`
- `carry_forward`
- `manual_adjustment`
- `burn`
- `migration_opening`
- `reversal`

Every entry has an idempotency key and a period month.

### API

```text
GET  /api/v1/credits/ledger
GET  /api/v1/credits/account/:studentUuid
POST /api/v1/credits/adjustments
POST /api/v1/credits/burn
POST /api/v1/credits/reversals
POST /api/v1/credits/grants
POST /api/v1/credits/carry-forward
GET  /api/v1/credits/reconciliation
```

### UI

- `/credits` — student search, balance, ledger, manual adjustment and burn
- `/credits/reconciliation` — monthly reconciliation report

Ledger rows can be reversed. Reversal writes a compensating entry and does not
edit the original row.

---

## Monthly grant

`POST /api/v1/credits/grants`

Body:

```json
{
  "periodMonth": "2027-01",
  "studentUuids": ["optional"]
}
```

Rules:

- Only active students are considered.
- Package is taken from `currentPackageId`, then `defaultPackageId`.
- Students without a package are skipped.
- Packages with zero credit are skipped.
- Idempotency key: `credit-grant-<studentUuid>-<periodMonth>`.
- Re-running the grant does not duplicate entries.
- New student registration uses the same key so the intake month is not
  granted twice.

Invoices are not created in M4. Monthly invoice generation is M5-01.

---

## Carry-forward

`POST /api/v1/credits/carry-forward`

Body:

```json
{
  "fromMonth": "2027-01",
  "toMonth": "2027-02",
  "studentUuids": ["optional"]
}
```

Carry-forward is a zero-sum ledger transfer:

1. Negative `carry_forward` entry in the source month.
2. Positive `carry_forward` entry in the target month.

This preserves the global ledger balance and makes the transfer visible in both
months. Idempotency keys include the student, source month and target month.

---

## Manual adjustment, burn and reversal

Manual adjustment:

```json
{
  "studentUuid": "…",
  "delta": 2,
  "periodMonth": "2027-01",
  "note": "Approved adjustment"
}
```

Burn:

```json
{
  "studentUuid": "…",
  "amount": 1,
  "periodMonth": "2027-01",
  "note": "Expired credit"
}
```

Reversal:

```json
{
  "entryId": 942,
  "note": "Entered in error"
}
```

A reversal of a reversal is rejected.

---

## Lesson credit integration

Lesson creation, correction and attendance changes now update the ledger:

- Attended lesson: target net is `-credit`.
- Absent lesson: target net is `0`.
- The service compares the current lesson ledger net with the target and writes
  only the difference.
- Entries use `refType = lesson` and `refId = lessonUuid`.
- Changing credit from 1 to 2 writes an additional `-1`.
- Changing attendance to absent writes a positive compensating entry.
- Correction approval uses the same adjustment helper.

---

## Reconciliation

`GET /api/v1/credits/reconciliation?periodMonth=YYYY-MM`

Returns:

- All-time ledger balance
- Entries grouped by reason
- Monthly grant total
- Lesson credit ledger total
- Carry-forward net
- Manual adjustment net
- Burn net
- Reversal net
- Expected lesson credit from `lessons.credit`
- Difference between expected and ledger

The lesson check compares:

```text
expected = -SUM(lesson.credit for attended lessons in month)
ledger   = SUM(credit ledger delta for lesson entries in month)
difference = ledger - expected
```

A difference of zero means lesson credit is fully reconciled.

---

## Verification

Verified locally with a temporary package and student:

- Package create, list, detail and update
- Opening credit from student registration
- Account balance and by-reason totals
- Monthly grant skipped an existing month
- Monthly grant created the next month
- Re-running the grant skipped existing entries
- Manual adjustment
- Burn
- Reversal
- Carry-forward zero-sum transfer
- Re-running carry-forward skipped
- Reconciliation totals and zero difference
- Lesson creation deducted credit
- Lesson correction changed the deduction
- Marking a lesson absent reversed the deduction
- Package and credit UI pages
- Student credit search and ledger
- Browser console: zero errors

Temporary package, student, lesson, ledger entries and test admin were removed.

Checks:

```bash
npm run typecheck
npm test
npm run build
```

All pass.

---

## Pending

- Monthly invoice creation (M5-01)
- Negative-balance policy
- Credit expiry
- Partial credit policy
- Burn second approval
- Teacher and student credit statements
- Scheduled monthly grant and carry-forward jobs
- CSV export and audit rows

---

## Known gaps

- Monthly grant does not create invoices yet; M5 owns invoices.
- Scheduled jobs are not wired; grants and carry-forward are manual actions.
- Lesson credit is integrated, but cancellation credit policy is still deferred.
- Migration opening balances remain as `monthly_grant` entries from the v2
  import and should be labelled `migration_opening` in the final migration.
- Credit changes do not write audit-log rows yet.
