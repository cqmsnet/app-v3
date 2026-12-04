# 38 — WhatsApp and Notifications

**Status:** Implemented locally — M7 complete
**Last updated:** 2026-12-04
**Source:** notification templates, queue, WhatsApp Cloud API adapter and broadcasts

---

## Scope

Implemented:

- WhatsApp provider adapter with mock and Meta Cloud API modes
- Template catalogue with per-locale bodies
- Notification queue and consumer
- Retry with backoff and permanent failure state
- Delivery log and manual retry
- Provider delivery webhook
- Invoice, payment, lesson, cancellation and payout triggers
- Broadcast preview, opt-out consent and delivery report
- Templates, Notifications and Broadcasts UI

---

## Schema

Migration `0012_ambitious_timeslip.sql` adds:

| Table / field | Purpose |
|---|---|
| `notification_templates.variables` | Allowed placeholder list |
| `notifications.idempotency_key` | Duplicate-send prevention |
| `notifications.ref_type`, `ref_id` | Related invoice, payment, lesson, payout or broadcast |
| `notifications.provider_message_id` | Provider delivery reference |
| `notifications.provider_response` | Provider response snapshot |
| `notifications.next_attempt_at` | Retry scheduling |
| `message_consents` | Broadcast opt-out per phone |
| `broadcasts` | Broadcast record and delivery counters |

The migration also seeds 16 default templates for:

- `invoice.issued`
- `payment.received`
- `lesson.scored`
- `lesson.cancelled`
- `lesson.rescheduled`
- `credit.granted`
- `payout.paid`
- `broadcast.announcement`

Each key has a Bahasa Melayu and English template.

---

## Provider

Environment:

- `WHATSAPP_PROVIDER` — `mock` for local testing; otherwise Meta mode
- `WHATSAPP_API_URL` — defaults to `https://graph.facebook.com/v20.0`
- `WHATSAPP_ACCESS_TOKEN`
- `WHATSAPP_PHONE_NUMBER_ID`
- `WHATSAPP_VERIFY_TOKEN`
- `WHATSAPP_APP_SECRET`

If access token or phone number ID is missing, the provider falls back to mock
mode. Mock messages are marked sent with a mock provider message ID.

---

## API

```text
GET   /api/v1/notification-templates
GET   /api/v1/notification-templates/:id
POST  /api/v1/notification-templates
PATCH /api/v1/notification-templates/:id

GET   /api/v1/notifications
POST  /api/v1/notifications/retry
POST  /api/v1/notifications/process
POST  /api/v1/notifications/test

GET   /api/v1/notifications/consents
POST  /api/v1/notifications/consents

POST  /api/v1/notifications/broadcasts/preview
POST  /api/v1/notifications/broadcasts
GET   /api/v1/notifications/broadcasts

GET   /api/v1/webhooks/whatsapp
POST  /api/v1/webhooks/whatsapp
```

Admin routes require Operations Admin, with Super Admin bypass. WhatsApp webhook
routes are public and registered before authenticated route groups.

---

## Queue and retry

1. `queueNotification` writes a pending notification with an idempotency key.
2. The notification ID is sent to the `JOBS` queue.
3. The queue consumer calls the provider.
4. Success stores the provider message ID and response.
5. Failure increments attempts and re-queues with `30s × attempt` backoff.
6. After three attempts the notification becomes failed.
7. Admins can retry a failed notification or process pending notifications.

The queue consumer is exported from `apps/api/src/index.ts`.

---

## Triggers

- Invoice generation → `invoice.issued`
- Manual payment and paid Billplz webhook → `payment.received`
- Lesson creation → `lesson.scored`
- Cancellation creation → `lesson.cancelled` or `lesson.rescheduled`
- Payout marked paid → `payout.paid`

Each trigger uses a deterministic idempotency key.

---

## Webhook

`GET /webhooks/whatsapp`

- Verifies `hub.mode` and `hub.verify_token`.
- Returns the challenge.

`POST /webhooks/whatsapp`

- Verifies `X-Hub-Signature-256` when `WHATSAPP_APP_SECRET` is configured.
- Reads Meta status entries.
- Updates the notification by provider message ID.
- Stores provider response and failure error.

---

## Broadcasts and consent

`POST /notifications/broadcasts/preview`

- Audiences: students, teachers, all.
- Deduplicates by phone.
- Excludes opted-out numbers.

`POST /notifications/broadcasts`

- Creates a broadcast record.
- Queues one notification per recipient.
- Stores broadcast UUID as the notification reference.
- Delivery counts are derived from notification statuses.

Consent:

- Stored per phone.
- `optOutBroadcast` excludes a number from broadcasts.
- Transactional notifications ignore broadcast opt-out.

---

## UI

- `/notifications` — delivery log, status totals, retry and process queue
- `/notifications/templates` — template catalogue, create and edit
- `/notifications/broadcasts` — broadcast composer, recipient preview, consent and history

---

## Verification

Verified locally:

- 16 seeded templates
- Custom template creation
- Test notification queued and sent in mock mode
- Queue processing
- Provider message ID and response stored
- WhatsApp delivery webhook updated notification status
- Failed status and error stored
- Retry reset the notification and sent it again
- Invoice, payment, lesson and cancellation triggers created notifications
- Broadcast preview counted 32 active teachers
- Opt-out reduced the preview to 31
- Broadcast queued 31 notifications
- Broadcast delivery report showed 31 sent
- Notifications, Templates and Broadcasts UI
- Browser console: zero errors

Temporary notifications, broadcasts, consent, template, student, invoice, payment,
lesson, package and test admin were removed.

Checks:

```bash
npm run typecheck
npm test
npm run build
```

All pass.

---

## Pending

- Live WhatsApp provider credentials and approval process
- Provider-specific template approval
- Inbound message handling and replies
- Scheduled invoice reminders
- Cost and quota reporting
- Dead-letter browser
- Email provider
- Notification retention policy
- Audit-log rows for broadcast actions

---

## Known gaps

- Live Meta Cloud API sending was not tested; local tests used mock mode.
- Webhook signature verification was exercised with no app secret configured.
- Broadcast sending is synchronous queueing; large audiences need batching and rate limiting.
- Broadcast status is derived from notification counts.
- Transactional messages ignore opt-out by design.
- The app does not handle inbound WhatsApp replies yet.
