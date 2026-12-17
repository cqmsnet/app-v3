# 40 — Public payment page (BayarCash FPX)

**Status:** Implemented locally, awaiting sandbox credentials and approval.
Payment gateway is **BayarCash** (API v3) with FPX Personal Banking (B2C,
channel `1`). Billplz is retired for new payments; historical `billplz`
payments remain readable.

---

## 1. Purpose

Students pay invoices themselves with FPX from a public page, without a CQMS
login. Staff generate a signed payment link per invoice and send it through
WhatsApp.

Flow:

1. Staff open an invoice and press **Generate payment link**.
2. Staff copy the link, open it, or share it through WhatsApp.
3. Student opens `/pay/<token>` and sees the invoice summary.
4. Student presses **Bayar … dengan FPX**.
5. The API creates a BayarCash payment intent and returns its hosted `url`.
6. Student picks a bank on BayarCash and completes FPX.
7. BayarCash calls `POST /api/v1/webhooks/bayarcash`.
8. The callback is verified, the payment is marked `succeeded`, the invoice is
   recalculated, a receipt is generated and the payment notification is queued.
9. The student is redirected back to `/pay/<token>?return=1`, where the page
   polls until the callback has been processed and shows the receipt number.

Trust rule: only the signed server callback settles a payment. The browser
return URL is for display only.

---

## 2. Routes

| Method | Path | Auth | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/invoices/:uuid/payment-link` | session | Signed public payment URL |
| `GET` | `/api/v1/public/invoices/:token` | public | Invoice summary for the public page |
| `POST` | `/api/v1/public/invoices/:token/bayarcash` | public | Create or reuse a payment intent |
| `POST` | `/api/v1/webhooks/bayarcash` | public, checksum-verified | Transaction callback |
| SPA | `/pay/:token` | public | `PublicPayPage` |

`/api/v1/public/*` and `/api/v1/webhooks/*` are exempt from the session
middleware in `apps/api/src/app.ts`.

### Payment link token

`<invoice-uuid>.<hmac-sha256-hex>` where the HMAC message is
`payment-link:<invoice-uuid>` and the key is `PAYMENT_LINK_SECRET`.
Comparison is constant time. Invalid or tampered tokens return `404`.

The token has no expiry. Revoking a link means rotating
`PAYMENT_LINK_SECRET` (invalidates every link) or voiding the invoice.

---

## 3. Environment

| Variable | Purpose |
|---|---|
| `BAYARCASH_TOKEN` | Personal Access Token, sent as `Authorization: Bearer …` |
| `BAYARCASH_PORTAL_KEY` | Portal key, sent in the intent body |
| `BAYARCASH_SECRET_KEY` | API Secret Key, HMAC key for request and callback checksums |
| `BAYARCASH_BASE_URL` | `https://api.console.bayar.cash/v3` (production) or `https://api.console.bayarcash-sandbox.com/v3` (sandbox) |
| `PAYMENT_LINK_SECRET` | HMAC key for public payment links |

All five are Cloudflare secrets in production. Local values live in the
git-ignored `apps/api/.dev.vars`.

---

## 4. Payment intent

`POST {BAYARCASH_BASE_URL}/payment-intents`

Headers: `Authorization: Bearer <token>`, `Content-Type: application/json`,
`Idempotency-Key: <payment-uuid>`.

Body: `payment_channel: 1`, `portal_key`, `order_number`, `amount` (decimal
string, e.g. `250.00`), `payer_name`, `payer_email`,
`payer_telephone_number`, `return_url`, `callback_url`, `metadata`
(invoice UUID), `checksum`.

- `order_number` = `CQMS` + last 20 hex characters of the payment UUID.
- Request checksum fields: `payment_channel`, `order_number`, `amount`,
  `payer_name`, `payer_email`; values trimmed, sorted by field name,
  `|`-joined, HMAC-SHA256 hex with the API Secret Key.
- If a pending `bayarcash` payment with a `vendor_url` exists for the same
  invoice and is younger than 45 minutes, the stored intent URL is reused
  (creating a new intent would orphan the first one).
- An older pending intent is refreshed in place with a new intent URL; a new
  payment row is only inserted when none exists.
- `recordedBy` is `null` because the payer is not a staff user.
- `payer_email` falls back to `no-reply@celikquran.com` when the student has
  no email on file.

`payments.method = 'bayarcash'`, `vendor = 'bayarcash'`,
`vendorReference = order_number`, `vendorUrl = intent url`,
`status = 'pending'`, and `data.bayarcash.intentId` is stored for support.

---

## 5. Transaction callback

`POST /api/v1/webhooks/bayarcash` accepts form-encoded or JSON bodies.
`record_type` must be `transaction`; anything else is acknowledged with `200`
and ignored (for example pre-transaction callbacks).

Checksum fields (fixed list, empty string when absent, values trimmed, sorted
by name, `|`-joined, HMAC-SHA256 hex, constant-time compare):

`record_type`, `transaction_id`, `exchange_reference_number`,
`exchange_transaction_id`, `order_number`, `currency`, `amount`,
`payer_name`, `payer_email`, `payer_bank_name`, `status`,
`status_description`, `datetime`.

Status handling:

| Status | Meaning | Action |
|---|---|---|
| `3` | Successful | Verify amount, mark `succeeded`, set `paidAt`, recalculate invoice, create receipt, queue notification |
| `2`, `4`, `5`, `7` | Failed, cancelled, abandoned, void | Mark `failed` while still pending |
| `8` | Refund | Mark `refunded` while still pending |
| `0`, `1`, `6` | New, pending, authorized | Acknowledge and ignore |

- Already-`succeeded` payments return `200` with `alreadyProcessed: true`.
- Amount mismatch returns `400` and leaves the payment pending for review.
- Unknown `order_number` returns `404`; bad checksum returns `401`.
- Every accepted result answers `200` so BayarCash does not retry forever.
- `transaction_id` is stored in `payments.data.bayarcash.transactionId`.

When `BAYARCASH_SECRET_KEY` is missing the webhook answers
`BAYARCASH_NOT_CONFIGURED` (400) instead of trusting unverified data.

---

## 6. Public page behaviour

`/pay/:token` (`apps/web/src/pages/PublicPayPage.tsx`):

- Shows invoice number, student, period, package, total, amount paid, balance
  and due date. Labels are English; messages are Bahasa Melayu.
- `Bayar <amount> dengan FPX` is disabled when the invoice is void or fully
  paid.
- After returning from BayarCash the page shows **Pembayaran sedang disahkan**
  and polls the summary every 5 seconds (up to 24 times); after that it stops
  polling and keeps the confirmation message. The waiting panel also offers
  **Cuba bayar semula dengan FPX** and **Semak status**. Retrying sends
  `{ forceNew: true }`, which marks the previous pending attempt `failed`,
  cancels its BayarCash payment intent when possible, and creates a fresh
  intent/order number.
- Paid invoices show the receipt number; void invoices show a cancellation
  notice.
- No student login, cookie or token is required beyond the signed link.

Link generation on the staff side lives in the invoice detail page
(**Student payment link**), with copy, open and WhatsApp share actions.

---

## 7. Manual fallback

If a callback never arrives, staff can still record a manual
`bank_transfer` payment from the invoice detail page. Before doing that,
confirm the transaction in the BayarCash console so the invoice is not
double-credited. A "check status" button that calls
`GET /v3/payment-intents/{id}` is a planned follow-up for local testing
without a public tunnel.

---

## 8. Open items

- Sandbox/production BayarCash credentials are not yet configured.
- Decide whether historical Billplz code paths should be removed entirely.
- Follow-up: `GET /v3/payment-intents/{id}` reconciliation endpoint to settle
  missed callbacks.
- Follow-up: expire or rotate public payment links automatically.

---

## 9. Deployment checklist

1. Create them in the Cloudflare dashboard under **Workers & Pages →
   cqms-v3-live-api → Settings → Variables and Secrets**:
   `BAYARCASH_TOKEN`, `BAYARCASH_PORTAL_KEY`, `BAYARCASH_SECRET_KEY`,
   `BAYARCASH_BASE_URL`, `PAYMENT_LINK_SECRET`.
2. Use `PAYMENT_LINK_SECRET` with at least 32 random bytes (for example
   `openssl rand -hex 32`). Rotating it invalidates every existing link.
3. Set `BAYARCASH_BASE_URL` to `https://api.console.bayar.cash/v3` for
   production (no trailing slash needed).
4. In the BayarCash console, whitelist the callback host
   `app.celikquran.com` and confirm the FPX channel is switched on.
5. Deploy the API, then open an unpaid invoice, generate a link and complete
   one low-value live payment to confirm the callback settles the invoice and
   generates the receipt.
6. Keep the old Billplz secrets until historical reconciliation no longer
   needs them.

---

## 10. Public receipt link and sharing

Receipts can be shared with students without a CQMS login.

| Method | Path | Auth | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/receipts/:uuid/share-link` | session | Signed public receipt URL |
| `GET` | `/api/v1/public/receipts/:token` | public | Receipt data for the public page |
| SPA | `/r/:token` | public | `PublicReceiptPage` with Download PDF |

- Token: `<receipt-uuid>.<hmac-sha256-hex>` signed with
  `PAYMENT_LINK_SECRET` over `receipt-link:<receipt-uuid>`.
- Void receipts cannot be shared (`409 RECEIPT_VOID`); voiding a receipt after
  a link was generated shows a cancellation notice on the public page.
- The public page renders the same one-page A4 `ReceiptDocument` component
  used by the invoice receipt modal and receipt detail page, with a
  **Download PDF** button (`singlePage: true`).
- Staff can share from **invoice → Receipt modal** or
  **Receipts → View**: **Create share link**, **Copy link**, **Open**, and
  **WhatsApp** (opens `wa.me` with the student's phone prefilled when
  available), or use **Download PDF** to attach the file manually.
- Receipt data helpers live in
  `apps/web/src/components/ReceiptDocument.tsx`.

### Receipts list year filter and combined receipt print

`GET /api/v1/receipts?periodYear=YYYY` filters receipts by the invoice period
year. The Receipts page has both **Month** and **Year** filters; selecting
one clears the other. Searching and pagination work across the whole year.

Each receipt row has a checkbox. Selecting two or more receipts for the same
student (voided receipts and other students are disabled) enables **Print
selected**, which downloads one A4 receipt PDF (`*-gabungan.pdf`) containing
one payment line per selected receipt/month and a combined total, using the
same `ReceiptDocument` letterhead format. Only receipts for one student can
be combined at a time.
