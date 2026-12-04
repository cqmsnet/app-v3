# 08 — Packages and Credits

**Status:** Implemented locally — M4 complete
**Last updated:** 2026-12-04

Implementation reference: [`33-packages-and-credits.md`](./33-packages-and-credits.md).

---

## Packages

A package defines what a student buys and what they receive.

| Field | Notes |
|---|---|
| `code` | Stable code, used in integrations |
| `name` | English display name |
| `mode` | `kbo`, `kbi`, `kbb` |
| `price_sen` | Integer sen |
| `credit` | Credits granted |
| `credit_hour` | Time value granted |
| `first_month_only` | Whether it is available only at intake |
| `is_default` | Whether it is a default package |
| `status` | `active`, `inactive`, `archived` |
| `sort` | Display order |

Rules:

- Package code must be unique.
- Price is snapshotted onto the invoice at issuance.
- Changing a package must not change historical invoices.
- Archived packages remain readable.

---

## Credit model

Credit is an **append-only ledger**.

```text
balance = SUM(delta) for student
```

There is no mutable `balance` column.

### Entry fields

| Field | Notes |
|---|---|
| `student_id` | Owner |
| `delta` | Positive adds, negative deducts |
| `reason` | Why the entry exists |
| `ref_type` / `ref_id` | Lesson, invoice, manual adjustment |
| `period_month` | Accounting month |
| `idempotency_key` | Prevents duplicates |
| `note` | Human explanation |
| `created_by`, `created_at` | Audit |

### Reasons

- `monthly_grant`
- `lesson_attended`
- `carry_forward`
- `manual_adjustment`
- `burn`
- `migration_opening`
- `reversal`

---

## Monthly grant

On the first day of the month, for each active student:

1. Determine the applicable package.
2. Create a credit entry for the package credit.
3. Create an invoice for the package price, unless carried forward.
4. Record the operation with an idempotency key per student and month.

Rules:

- Running the job twice must not double-grant.
- Inactive or removed students are skipped.
- A student with an existing invoice for the month is skipped or handled by an
  explicit carry-forward rule.

---

## Carry-forward

Carry-forward moves unused credit into a future month.

Proposed behaviour:

- The closing balance is calculated from the ledger.
- A `carry_forward` entry is written for the next month.
- The invoice records the carry-forward amount.
- The original entries remain unchanged.

Negative balances are **TBD**. If allowed, they must be explicit ledger entries
with a reason, never a silently overwritten balance.

---

## Burn

Burn removes credit that cannot be used.

- Requires `credits.adjust` permission.
- Requires a reason.
- Writes a negative ledger entry with `reason = burn`.
- Is audited.
- Is reportable.

---

## Manual adjustment

A manual adjustment must include:

- Student
- Amount
- Reason
- Reference, if any
- Effective month
- Actor

Manual adjustments are never destructive. Reversing an adjustment writes a
compensating entry.

---

## Invariants

1. Balance is always derivable from the ledger.
2. No ledger entry is updated or deleted.
3. Every lesson deduction has a matching lesson reference.
4. Every monthly grant has a matching invoice or explicit exemption.
5. Every entry has an idempotency key.
6. A reversal references the original entry.
7. Reporting totals match ledger sums.

---

## Reconciliation

Provide a reconciliation report that compares:

- Credit granted
- Credit used
- Credit burned
- Credit carried forward
- Calculated balance
- Expected balance from invoices and lessons

Any difference must be explainable by a ledger entry.

---

## Migration from v2

v2 stores `student_credit` with `total_credit`, `used_credit` and
`balance_credit`. These are mutable snapshots, not a ledger.

Migration approach:

1. Import opening balance as `migration_opening`.
2. Import each historical lesson as a `lesson_attended` deduction, if the
   original credit data allows it.
3. Import carry-forward entries where identifiable.
4. Validate the resulting balance against v2's final balance.
5. Record unexplained differences explicitly.

Do not invent ledger history that cannot be supported by source data.

---

## Open decisions

- Whether negative balances are allowed.
- Credit effect of absence and cancellation.
- Whether credit expires.
- Whether partial credits are allowed.
- How carry-forward interacts with package changes.
- Whether burn requires a second approval.
- Exact reconciliation tolerance.
