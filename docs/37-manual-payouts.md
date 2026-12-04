# 37 — Manual Payouts

**Status:** Implemented locally — M6 complete
**Last updated:** 2026-12-04
**Source:** manual payout schema, payout items, payout proofs and teacher records

---

## Scope

M6 records manual payouts only. CQMS does not calculate teacher pay, statutory
deductions or rate rules.

Implemented:

- Manual payout records
- Optional payout items
- Draft editing
- Submit → approve → paid workflow
- Void with reason
- Payout proof upload and attachment
- Payout reports
- Teacher self-view for their own payout records

---

## Payout record

| Field | Purpose |
|---|---|
| `teacher_id` | Payee |
| `period_month` | Payout month |
| `amount_sen` | Manual amount |
| `status` | `draft`, `submitted`, `approved`, `paid`, `void` |
| `remarks` | Note |
| `approved_by`, `approved_at` | Approval trace |
| `paid_at`, `payment_reference` | Payment trace |
| `created_by`, `created_at` | Creation trace |
| `voided_at`, `void_reason` | Void trace |

Optional:

- `payout_items` for a manual breakdown
- `payout_proofs` linked to uploaded files

---

## Workflow

```text
draft -> submitted -> approved -> paid
                         |
                         +-> void
```

Rules:

- Only drafts can be edited or submitted.
- Only submitted payouts can be approved.
- Only approved payouts can be marked paid.
- Paid payouts cannot be voided.
- Void requires a reason.
- One non-void payout per teacher and month.

---

## API

```text
GET   /api/v1/payouts
GET   /api/v1/payouts/reports
GET   /api/v1/payouts/:uuid
POST  /api/v1/payouts
PATCH /api/v1/payouts/:uuid
POST  /api/v1/payouts/:uuid/submit
POST  /api/v1/payouts/:uuid/approve
POST  /api/v1/payouts/:uuid/pay
POST  /api/v1/payouts/:uuid/void
POST  /api/v1/payouts/:uuid/proofs
GET   /api/v1/me/payouts
```

All payout-management routes require Operations Admin, with Super Admin
bypass. `/me/payouts` requires authentication and resolves the logged-in user's
teacher profile.

---

## Proof upload

Uses the shared file service:

- Upload field: `file`
- Purpose: `payout_proof`
- Allowed: JPEG, PNG, WebP, PDF
- Maximum: 5MB
- Proof file is attached with `POST /payouts/:uuid/proofs`
- Duplicate attachment of the same file is rejected
- Proof files are not deleted; history is kept

---

## UI

- `/payouts` — payout directory, filters and summary
- `/payouts/new` — create manual payout
- `/payouts/:uuid/edit` — edit a draft
- `/payouts/:uuid` — detail, workflow, items and proof upload
- `/payouts/reports` — monthly payout report
- `/my-payouts` — teacher self-view

Payout detail shows:

- Teacher, month, amount and status
- Approval and payment trace
- Manual items
- Proof files
- Workflow actions for the current status

---

## Reports

`GET /api/v1/payouts/reports?periodMonth=YYYY-MM`

Returns:

- Status counts and amounts
- Payout totals by teacher
- Proof counts
- Lesson counts and credit totals for reference only
- Pending approval list

The report does not calculate pay. Lesson totals are context only.

---

## Teacher self-view

`GET /api/v1/me/payouts`

- Finds the teacher profile for the logged-in user.
- Returns submitted, approved, paid and void payouts.
- Drafts remain internal.
- UI is available at `/my-payouts`.
- Users without a teacher profile receive a clear `NOT_TEACHER` response.

---

## Verification

Verified locally with a temporary teacher, payout and proof:

```text
Payout: RM 160.00
Items: Kelas RM 120.00 + Bonus RM 30.00
Status flow: draft → submitted → approved → paid
Proof: payout_proof PDF attached
Payment reference: BANK-M6-1
```

Verified:

- Payout creation with items
- Draft list and detail
- Draft amount and remarks update
- Submit action
- Approve action
- Proof upload and attachment
- Mark paid with reference
- Payout report by teacher
- Teacher invite, login and self-view
- Teacher self-view only showed non-draft payout
- Payout list, detail and report UI
- Browser console: zero errors

Temporary teacher, payout, items, proof and file metadata were removed.

Checks:

```bash
npm run typecheck
npm test
npm run build
```

All pass.

---

## Pending

- Two-person approval policy
- Payout item requirement policy
- Payout proof retention policy
- Teacher notification when payout is paid
- Teacher proof viewing
- v2 payout migration
- Audit-log rows for workflow actions
- CSV export for payout reports

---

## Known gaps

- Proof files are streamed through the API, not signed R2 URLs.
- Teacher self-view does not expose proof files yet.
- Paid payouts cannot be voided; refund/reversal policy is not implemented.
- Approval can be performed by the same user who submitted the payout.
- Payout reports are live queries, not cached snapshots.
