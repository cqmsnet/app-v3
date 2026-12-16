# 36 — Payments, Receipts and Billplz

**Status:** M5 complete locally — M5-03 to M5-08
**Last updated:** 2026-12-16
**Source:** payments, receipts, files, Billplz v3 API and finance reporting

> **Superseded for new online payments:** Billplz is retired in favour of
> BayarCash FPX. See [`40-public-payment-bayarcash.md`](./40-public-payment-bayarcash.md).
> Historical `billplz` rows remain readable and are kept for reconciliation.

---

## M5-03 — Manual payments and proof upload

### File upload

```text
POST /api/v1/files
GET  /api/v1/files/:uuid
```

- Multipart form field: `file`
- Purpose field: `payment_proof`, `payout_proof` or `profile_image`
- Allowed types: JPEG, PNG, WebP, PDF
- Maximum size: 5MB
- Stored in R2 under `<purpose>/<YYYY-MM>/<uuid>.<ext>`
- Metadata stored in `files`
- Download is authenticated and streamed through the Worker

### Payment API

```text
GET  /api/v1/payments
GET  /api/v1/payments/:uuid
POST /api/v1/payments
```

Manual payment body:

```json
{
  "invoiceUuid": "…",
  "amountSen": 2000,
  "method": "bank_transfer",
  "paidAt": "2026-12-04",
  "vendorReference": "BANK-REF-1",
  "proofFileUuid": "…"
}
```

Rules:

- Invoice must exist, not be void and not be fully paid.
- Amount must be positive.
- Overpayment is rejected.
- Proof must be a `payment_proof` file.
- Manual payments are stored as `succeeded`.
- Invoice status becomes `partial` or `paid` based on the succeeded payment total.
- A receipt is issued automatically.

### UI

- Invoice detail has a **Record payment** form.
- Payments page lists all payments with method, status, amount and proof/receipt links.

---

## M5-04 — Receipts

```text
GET  /api/v1/receipts
GET  /api/v1/receipts/:uuid
POST /api/v1/receipts/:uuid/void
```

- One receipt per successful payment.
- Receipt number format: `RC-YYYYMM-000001`.
- Receipt is issued inside the same flow as the payment.
- Receipt list and detail screens.
- Receipt can be voided without deleting the record.
- Payment and invoice links are available from the receipt.

### UI

- `/receipts` — receipt list
- `/receipts/:uuid` — receipt detail and void action

---

## M5-05 — Billplz bill creation

```text
POST /api/v1/invoices/:uuid/billplz
```

Environment:

- `BILLPLZ_API_KEY`
- `BILLPLZ_COLLECTION_ID`
- `BILLPLZ_BASE_URL` — optional, defaults to `https://www.billplz.com`
- `BILLPLZ_X_SIGNATURE_KEY` — webhook verification

Flow:

1. Check invoice is unpaid or partial.
2. Reuse an existing pending Billplz payment for the same invoice.
3. Create a Billplz v3 bill for the outstanding amount.
4. Store a pending `billplz` payment with bill ID and bill URL.
5. Return the payment UUID and bill URL.

If Billplz is not configured, the API returns `BILLPLZ_NOT_CONFIGURED`.

### UI

Invoice detail has **Create Billplz bill** and an **Open bill** link.

---

## M5-06 — Billplz webhook

```text
POST /api/v1/webhooks/billplz
```

- Public endpoint, no session required.
- Payload is `application/x-www-form-urlencoded`.
- Requires `BILLPLZ_X_SIGNATURE_KEY`.
- Signature source string:
  - all fields except `x_signature`
  - keys sorted ascending, case-insensitive
  - each key concatenated with its value
  - pairs joined with `|`
- Signature is HMAC-SHA256, hex encoded.
- Invalid signature returns HTTP 401.
- Unknown bill returns HTTP 404.
- Amount must match the pending payment.
- Paid callback marks the payment succeeded, updates the invoice and issues a receipt.
- Replayed callbacks are idempotent and return `alreadyProcessed`.
- Non-paid callbacks are acknowledged without changing the payment.

Webhook route is registered before authenticated route groups so it cannot be
blocked by session middleware.

---

## M5-07 — Payment reconciliation

```text
GET /api/v1/payments/reconciliation?periodMonth=YYYY-MM
```

Returns:

- Invoiced amount
- Paid amount
- Outstanding amount
- Invoice status counts
- Pending and failed payment counts and amounts
- Collections grouped by method
- Exception queue for pending and failed payments

### UI

`/payments/reconciliation` shows summary cards, invoice status, exceptions and
collections by method.

---

## M5-08 — Finance reports

```text
GET /api/v1/reports/finance?periodMonth=YYYY-MM
```

Returns:

- Invoice issued, unpaid, partial, paid and void counts
- Invoiced amount
- Collections by method
- Collected amount
- Outstanding amount
- Receipt count and amount

### UI

`/reports/finance` provides the monthly finance report.

---

## Verification

Verified locally with a temporary package, student and invoices:

- Proof upload as PDF and metadata stored
- Partial manual payment RM 20.00
- Invoice changed to `partial`
- Receipt `RC-202705-000001` issued
- Final payment RM 30.00
- Invoice changed to `paid`
- Overpayment rejected
- Billplz not configured handled cleanly
- Pending Billplz payment processed through a signed test webhook
- Webhook amount, signature and idempotency checks
- Invalid signature returned 401
- Receipt issued after webhook payment
- Receipt list and detail
- Payment list with proof and receipt links
- Payment reconciliation
- Finance report totals
- Invoice detail payment form through the UI
- Browser console: zero errors

Temporary package, student, invoices, payments, receipts, file metadata and test
admin were removed.

Checks:

```bash
npm run typecheck
npm test
npm run build
```

All pass.

---

## Schema

Migration `0011_mysterious_bullseye.sql` adds:

| Table | Field | Purpose |
|---|---|---|
| `payments` | `vendor_url` | Billplz bill URL |

No other schema change was required.

---

## Pending

- Live Billplz credentials and collection configuration
- Billplz redirect verification
- Receipt PDF generation and print view
- Due-date policy and reminders
- Refund and overpayment policy
- Payment proof review queue and duplicate detection
- Finance exports
- Audit-log rows for payments, receipts and vouchers
- Scheduled invoice and reconciliation jobs

---

## Known gaps

- Billplz creation and webhook were tested with a local signature key and a
  simulated pending bill; no live Billplz account was used.
- Receipts are HTML records only, not downloadable PDFs yet.
- Overpayment is rejected rather than allocated to future invoices.
- Refunds are not implemented.
- Proof files are streamed through the API, not signed R2 URLs.
- Voiding a receipt does not reverse its payment.
