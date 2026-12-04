# 09 — Invoices, Receipts and Payments

**Status:** Implemented locally — M5 complete
**Last updated:** 2026-12-04

Implementation references:
[`34-invoice-generation.md`](./34-invoice-generation.md),
[`35-invoice-list-detail.md`](./35-invoice-list-detail.md) and
[`36-payments-receipts-billplz.md`](./36-payments-receipts-billplz.md).

---

## Monthly billing cycle

1. Close the previous month.
2. Generate credit and invoices for active students.
3. Issue invoices and notify students.
4. Record payments as they arrive.
5. Reconcile partial, complete and carried-forward payments.
6. Produce finance reports.
7. Archive closed months after the retention window.

The job must be idempotent per student and month.

---

## Invoice

| Field | Notes |
|---|---|
| `uuid` | Public identifier |
| `student_id` | Billed student |
| `period_month` | `YYYY-MM` |
| `package_id` | Package snapshot reference |
| `package_code` | Copied at issuance |
| `amount_sen` | Amount due |
| `carryforward_credit` | Credit carried into the month |
| `status` | See below |
| `issued_at` | Issue timestamp |
| `due_date` | Payment due date |
| `voided_at` | If voided |
| `void_reason` | Mandatory when voided |

### Statuses

Proposed:

| Status | Meaning |
|---|---|
| `unpaid` | No payment recorded |
| `partial` | Some payment recorded |
| `paid` | Fully paid |
| `void` | Cancelled, no longer collectible |
| `carried_forward` | Replaced by a later invoice |

The final status set is TBD.

### Rules

- An invoice is never deleted.
- Editing an issued invoice requires permission and a reason.
- Voiding an invoice requires permission and a reason.
- Invoice totals must be reproducible from its lines or snapshot.
- A student should not have two active invoices for the same month.

---

## Payment

A payment records money received or attempted.

| Field | Notes |
|---|---|
| `uuid` | Public identifier |
| `invoice_id` | Target invoice |
| `student_id` | Payer |
| `amount_sen` | Amount |
| `method` | Billplz, bank transfer, cash, manual |
| `vendor` | Billplz or other |
| `vendor_reference` | External bill or transaction ID |
| `status` | Pending, succeeded, failed, refunded |
| `proof_file_id` | For manual payments |
| `paid_at` | When payment occurred |
| `recorded_by` | Actor |

### Rules

- A payment can be partial.
- Overpayment is TBD; do not silently absorb it.
- Failed payments remain visible.
- A refund is a separate compensating record, not a deletion.
- Payment proof is stored in R2 and linked to the payment.

---

## Receipt

A receipt is the official acknowledgement of a successful payment.

| Field | Notes |
|---|---|
| `receipt_number` | Human-readable, unique |
| `payment_id` | Source payment |
| `invoice_id` | Related invoice |
| `amount_sen` | Amount acknowledged |
| `issued_at` | Issue timestamp |
| `issued_by` | Actor |
| `voided_at` | If voided |

Whether receipts and payments are separate tables is **TBD**. They may be
combined if the business does not need a distinct receipt entity.

---

## Billplz integration

Proposed flow:

1. Create a Billplz bill for an invoice.
2. Store the bill ID and payment reference.
3. Receive the callback.
4. Verify the provider signature.
5. Verify amount, invoice and status.
6. Record the payment idempotently.
7. Issue a receipt.
8. Notify the student.

Requirements:

- Signature verification is mandatory.
- Amount and reference are checked against the invoice.
- Callback handling is idempotent.
- Failed verification is logged and rejected.
- Secrets are stored in Cloudflare secrets.
- TLS verification is always enabled.

See [`15-security.md`](./15-security.md).

---

## Manual payments

Manual payment flow:

1. Finance uploads proof.
2. Finance records amount, method and reference.
3. Payment is linked to an invoice.
4. Receipt is issued.
5. Audit row is written.

Requirements:

- File type and size validation.
- Signed URL access only.
- No public bucket.
- Duplicate proof detection where feasible.

---

## Reconciliation

The finance view must show:

- Invoice total
- Amount paid
- Outstanding amount
- Payments and receipts
- Unmatched payments
- Overpayments
- Failed or pending Billplz payments

Every payment must be attributable to an invoice or explicitly marked as
unallocated.

---

## Void, refund and credit note

**TBD.** Options:

- Void invoice with compensating ledger entry.
- Refund payment as a negative payment.
- Issue a credit note that offsets a future invoice.

The chosen model must preserve history and never delete financial records.

---

## Reporting

Finance reports should include:

- Invoices issued
- Invoices paid
- Outstanding balance
- Collections by method
- Receipts issued
- Failed payments
- Manual payment proofs pending review

---

## Migration from v2

Legacy tables:

- `invoice`
- `receipt`
- `student_credit`
- `inform_log` for invoice and credit messages

Preserve:

- Invoice unique references
- Month
- Amount and amount paid
- Status
- Receipt references
- Payment proof paths

Validate:

- Invoice totals equal receipts plus outstanding.
- No duplicate invoice per student per month.
- No orphan receipts.
- Carry-forward amounts match credit history.

---

## Open decisions

- Exact invoice status set.
- Whether invoices and receipts are separate tables.
- Overpayment and refund policy.
- Whether credit notes are required.
- Due date and reminder schedule.
- Billplz collection and callback configuration.
- Whether cash payments are allowed.
- Receipt numbering format.
