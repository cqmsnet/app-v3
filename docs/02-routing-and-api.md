# 02 — Routing and API

**Status:** Settled routing shape, proposed API conventions
**Last updated:** 2026-12-02

---

## SPA routing

CQMS v3 uses browser history routing.

- Patterns: `/{segment1}` and `/{segment1}/{segment2}`
- No hashbang (`#!`) routes.
- No `/app` or other application prefix.
- No query-string-based page routing for primary navigation.
- Cloudflare Pages must serve `index.html` for unknown non-API paths.
- Collection/list routes are plural.
- Detail, edit, create and form routes are singular and use the record UUID.

Examples:

```text
/                        Dashboard
/students                Student list
/student/new             New student form
/student/:uuid           Student detail
/student/:uuid/edit      Edit student form
/teachers                Teacher list
/teacher/:uuid           Teacher detail
/classes                 Class list
/class/:uuid             Class detail
/lessons                 Lesson list
/lesson/:uuid            Lesson detail
/lesson/score            Lesson score form
/lesson/cancel           Cancellation form
/lessons/history         Lesson history
/invoices                Invoice list
/invoice/:uuid           Invoice detail
/payments                Payment list
/payments/reconciliation Payment reconciliation
/receipts                Receipt list
/receipt/:uuid           Receipt detail
/payouts                 Manual payout list
/payout/new              New payout form
/payout/:uuid            Payout detail
/payout/:uuid/edit       Edit payout form
/payouts/reports         Payout reports
/my-payouts              Teacher payout self-view
/notifications           Notification delivery log
/notifications/templates Notification templates
/notifications/broadcasts Broadcasts and consent
/packages                Package management
/package/new             New package form
/credits                 Student credit account
/credits/reconciliation  Monthly credit reconciliation
/reports                 People and class reports
/reports/operations      Operational report
/reports/operations-health Operations health
/reports/finance         Finance report
/tickets                 Help desk tickets
/ticket/:uuid            Ticket detail
/corrections             Lesson correction review
/users                   User and access management
```

API routes are unaffected and remain under `/api/v1`.

Deep links must work on refresh and when opened directly.

---

## API namespace

All API routes live under:

```text
/api/v1/...
```

This avoids collisions with SPA routes. The SPA and API are same-origin in
production.

Examples:

```text
GET    /api/v1/session
POST   /api/v1/auth/login        Web: set HttpOnly cookie
POST   /api/v1/auth/token        iOS: issue access + refresh tokens
POST   /api/v1/auth/refresh      iOS: rotate refresh token
POST   /api/v1/auth/logout       Revoke current session
GET    /api/v1/sessions          List active devices/sessions
DELETE /api/v1/sessions/:id      Revoke a device/session
GET    /api/v1/students
GET    /api/v1/students/:uuid
POST   /api/v1/students
PATCH  /api/v1/students/:uuid
GET    /api/v1/lessons
GET    /api/v1/lessons/today
GET    /api/v1/lessons/prefill
GET    /api/v1/lessons/class-options
GET    /api/v1/lessons/:uuid
POST   /api/v1/lessons
PATCH  /api/v1/lessons/:uuid
GET    /api/v1/cancellations
POST   /api/v1/cancellations
PATCH  /api/v1/cancellations/:uuid
GET    /api/v1/corrections
POST   /api/v1/lessons/:uuid/corrections
POST   /api/v1/corrections/:uuid/approve
POST   /api/v1/corrections/:uuid/reject
GET    /api/v1/invoices
GET    /api/v1/invoices/:uuid
POST   /api/v1/invoices/:uuid/void
POST   /api/v1/invoices/generate
POST   /api/v1/invoices/:uuid/billplz
POST   /api/v1/webhooks/billplz
GET    /api/v1/payments
POST   /api/v1/payments
GET    /api/v1/payments/reconciliation
GET    /api/v1/receipts
GET    /api/v1/receipts/:uuid
POST   /api/v1/receipts/:uuid/void
POST   /api/v1/files
GET    /api/v1/files/:uuid
GET    /api/v1/reports/finance
GET    /api/v1/payouts
POST   /api/v1/payouts
GET    /api/v1/payouts/reports
PATCH  /api/v1/payouts/:uuid
POST   /api/v1/payouts/:uuid/submit
POST   /api/v1/payouts/:uuid/approve
POST   /api/v1/payouts/:uuid/pay
POST   /api/v1/payouts/:uuid/void
POST   /api/v1/payouts/:uuid/proofs
GET    /api/v1/me/payouts
GET    /api/v1/notification-templates
POST   /api/v1/notification-templates
PATCH  /api/v1/notification-templates/:id
GET    /api/v1/notifications
POST   /api/v1/notifications/retry
POST   /api/v1/notifications/process
GET    /api/v1/notifications/consents
POST   /api/v1/notifications/consents
POST   /api/v1/notifications/broadcasts/preview
POST   /api/v1/notifications/broadcasts
GET    /api/v1/notifications/broadcasts
GET    /api/v1/webhooks/whatsapp
POST   /api/v1/webhooks/whatsapp
GET    /api/v1/packages
POST   /api/v1/packages
PATCH  /api/v1/packages/:code
GET    /api/v1/credits/ledger
GET    /api/v1/credits/account/:studentUuid
POST   /api/v1/credits/adjustments
POST   /api/v1/credits/burn
POST   /api/v1/credits/reversals
POST   /api/v1/credits/grants
POST   /api/v1/credits/carry-forward
GET    /api/v1/credits/reconciliation
GET    /api/v1/reports/people-classes
GET    /api/v1/reports/dashboard
GET    /api/v1/reports/operations
GET    /api/v1/reports/operations-health
GET    /api/v1/reports/operations/export
GET    /api/v1/reports/finance
GET    /api/v1/reports/finance/export
GET    /api/v1/tickets
POST   /api/v1/tickets
PATCH  /api/v1/tickets/:uuid
POST   /api/v1/tickets/:uuid/messages
```

Archive routes are deferred. When the archive feature is delivered, add:

```text
GET /api/v1/archives
GET /api/v1/archives/:month
GET /api/v1/archives/:month/:entityType
GET /api/v1/archives/:month/:entityType/:entityId
```

They will be read-only and require `archives.browse`.

---

## Response conventions

### Success

```json
{
  "data": {},
  "meta": {
    "requestId": "req_...",
    "page": 1,
    "perPage": 30,
    "total": 120
  }
}
```

### Error

```json
{
  "error": {
    "code": "FORBIDDEN",
    "messageKey": "errors.forbidden",
    "message": "You do not have access to this area.",
    "fields": {}
  },
  "meta": {
    "requestId": "req_..."
  }
}
```

Rules:

- `code` is stable and machine-readable.
- `messageKey` is used for translation.
- `message` is an English fallback, not the source of truth.
- Validation errors return per-field details.
- Never expose stack traces or SQL in production.

### Status codes

| Code | Meaning |
|---|---|
| 200 | Success |
| 201 | Created |
| 204 | No content |
| 400 | Invalid request |
| 401 | Not authenticated |
| 403 | Not authorized |
| 404 | Not found |
| 409 | Conflict or duplicate |
| 422 | Validation failed |
| 429 | Rate limited |
| 500 | Unexpected server error |

---

## Pagination and filtering

Default:

- `page` starts at 1.
- `perPage` defaults to 30, maximum to be defined.
- Responses include `total`.
- Sorting uses an allow-list of columns, never raw SQL from the client.
- Filtering uses explicit query parameters.

Example:

```text
GET /api/v1/students?page=1&perPage=30&status=active&q=nur
```

---

## Idempotency

Every mutation that creates money, credit, invoice, receipt, payout, archive or
notification must accept an idempotency key.

```text
Idempotency-Key: 7f4c2c1e-...
```

Behaviour:

- Same key and same payload returns the original result.
- Same key and different payload returns `409`.
- Keys are stored with a TTL appropriate to the operation.

This protects against double submission, retries and queue redelivery.

---

## Authentication transport

Dual-mode:

### Web

- HttpOnly, Secure, SameSite=Lax session cookie.
- Opaque session token, hashed in `auth_sessions`.
- Session records in D1, with optional KV cache.
- CSRF token required for state-changing cookie-authenticated requests.
- Session rotation after login and privilege change.
- No tokens in `localStorage`.

### iOS and native clients

- `Authorization: Bearer <access-token>`.
- Opaque access token, short-lived.
- Opaque refresh token, longer-lived and rotated.
- Tokens stored in the iOS Keychain.
- No CSRF check for bearer requests.
- Per-device session listing and revocation.

Both adapters resolve to the same principal, permissions and audit trail. See
[`05-authentication.md`](./05-authentication.md).

---

## CORS and CSRF

- Production SPA and API are same-origin at `app.celikquran.com`.
- CORS should be closed by default.
- Preview deployments require an explicit allow-list.
- CSRF protection is mandatory for cookie-authenticated mutations.
- Bearer-authenticated native requests do not use CSRF, but must validate the
  token and its expiry.
- iOS requests are not subject to browser CORS.
- Webhooks are authenticated by provider signature, not cookies or bearer
  tokens.

---

## Validation

- Validate all input at the API boundary.
- Use a shared schema definition where possible.
- Reject unknown fields on sensitive payloads.
- Validate file type, size and magic bytes separately.
- Never trust client-computed totals.

---

## Versioning

- `/api/v1` is the initial version.
- Breaking changes require a new version.
- Additive changes are allowed within a version.
- Deprecations must be documented in `STATUS.md` and the relevant area doc.

---

## Open decisions

- API style: REST as proposed, or RPC-style endpoints.
- CSRF token strategy for the web SPA and webhooks.
- Standard query parameter names for filters and sorting.
- Error message catalogue and translation ownership.
