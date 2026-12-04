# 10 — Manual Payouts

**Status:** Implemented locally — M6 complete
**Last updated:** 2026-12-04

Implementation reference: [`37-manual-payouts.md`](./37-manual-payouts.md).

---

## Scope

CQMS v3 does **not** calculate teacher payouts.

It records the manual payout decision and its evidence:

- Teacher
- Month
- Amount
- Status
- Approval
- Payment proof
- Remarks

All payroll calculation, statutory deductions and rate rules happen outside
CQMS.

The old v2 payout logic is incomplete and must not be used as a calculation
reference.

---

## Payout record

| Field | Notes |
|---|---|
| `uuid` | Public identifier |
| `teacher_id` | Payee |
| `period_month` | `YYYY-MM` |
| `amount_sen` | Manual amount |
| `status` | See workflow |
| `remarks` | Reason or note |
| `approved_by` | Authorized approver |
| `approved_at` | Approval timestamp |
| `paid_at` | Payment timestamp |
| `payment_reference` | Bank or transfer reference |
| `created_by`, `created_at` | Audit |
| `voided_at`, `void_reason` | If cancelled |

Optional:

- `payout_items` for a manual breakdown
- `payout_proofs` for uploaded evidence

---

## Workflow

Proposed statuses:

```text
draft -> submitted -> approved -> paid
                          |
                          +-> void
```

| Status | Meaning |
|---|---|
| `draft` | Being prepared |
| `submitted` | Awaiting approval |
| `approved` | Approved, not yet paid |
| `paid` | Payment completed |
| `void` | Cancelled with reason |

The exact workflow is TBD. The minimum requirement is that approval and payment
are recorded separately.

---

## Permissions

| Action | Permission |
|---|---|
| View payouts | `payouts.view` |
| Create or edit draft | `payouts.manage` |
| Approve | `payouts.approve` |
| Mark paid | `payouts.manage` |
| Void | `payouts.approve` |
| View proofs | `payouts.view` + file access |

A user who creates a payout should not be the only approver, if two-person
control is enabled.

---

## Evidence

- Payment proof is uploaded to R2.
- Proof access uses signed URLs.
- The file is linked to the payout.
- Deleting a proof is not allowed; replace it and keep history.

---

## Reports

The payout area should provide:

- Payouts by month
- Payouts by teacher
- Pending approvals
- Paid versus unpaid
- Payment proof status
- Historical payout records

Lesson totals can be shown alongside payouts for reference, but they do not
calculate the payout.

---

## Migration from v2

Legacy table: `payout`.

Preserve:

- Teacher
- Month
- Amount
- Status
- Remarks
- Proof paths
- Creation and modification dates

If the v2 calculation fields cannot be reconciled, import the final amount
only and record a migration note. Do not invent missing breakdowns.

---

## Open decisions

- Exact status workflow.
- Whether approval requires a second user.
- Whether payout items are required.
- Whether payout can cover multiple months at once.
- Whether negative adjustments are allowed.
- Payout proof retention period.
- Whether teachers can view their own payout records.
