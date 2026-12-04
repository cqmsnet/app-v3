# 11 — WhatsApp and Notifications

**Status:** Implemented locally — M7 complete
**Last updated:** 2026-12-04

Implementation reference: [`38-whatsapp-notifications.md`](./38-whatsapp-notifications.md).

---

## Purpose

Send operational and financial notifications to students, guardians and staff.

Examples:

- Invoice issued
- Payment received
- Invoice reminder
- Credit granted
- Lesson score submitted
- Lesson cancelled or rescheduled
- OTP
- Broadcast announcement

---

## Provider

**TBD.** Options:

- Existing Wabot provider used by v2
- Meta WhatsApp Cloud API
- Another business messaging provider

Requirements:

- Delivery status and retries
- Template management
- Rate limiting
- Cost visibility
- Webhook for delivery and replies
- Provider secrets in Cloudflare secrets

---

## Message model

| Field | Notes |
|---|---|
| `key` | Stable template key, e.g. `invoice.issued` |
| `channel` | WhatsApp, email, in-app |
| `locale` | `en` or `ms` |
| `body` | Template with placeholders |
| `variables` | Allowed placeholders |
| `status` | Active or inactive |

Example key:

```text
invoice.issued
```

The template decides the wording. The application passes structured variables,
not pre-built sentences.

---

## Queue and delivery

1. Application writes a notification request.
2. Request is queued.
3. Worker sends through the provider.
4. Result is stored.
5. Failed messages retry with backoff.
6. Permanent failures go to a dead-letter state.

Requirements:

- Idempotency key per notification.
- Maximum retry count.
- No duplicate sends on queue redelivery.
- Rate limit per provider and per recipient.
- Delivery log retained for the configured period.

---

## Consent and opt-out

- Store consent per phone number.
- Respect opt-out for non-transactional broadcasts.
- Transactional messages such as OTP and payment confirmation may still be
  required by policy.
- Never send to a number that has opted out of broadcasts.

---

## Language

- Input labels, button text and table column headers are English.
- Default messages, titles and descriptions are Bahasa Melayu.
- Message keys are language-neutral.
- The rendered message uses the recipient's locale.
- Fallback to Bahasa Melayu when a translation is missing, then English.

See [`16-i18n.md`](./16-i18n.md).

---

## Logs

Store:

- Recipient phone
- Template key
- Locale
- Status
- Provider response
- Attempts
- Timestamps
- Related entity, such as invoice or lesson

Do not log secrets or full message bodies containing sensitive data beyond the
retention policy.

---

## Broadcasts

Bulk sending requires:

- `whatsapp.send` permission
- Recipient list preview
- Exclusion of opted-out contacts
- Test send
- Confirmation
- Rate limiting
- Delivery report

---

## Open decisions

- Provider selection.
- Template ownership and approval process.
- Retry and dead-letter policy.
- Retention period for message logs.
- Whether replies are handled in-app.
- Whether email is also required.
- Whether students or guardians receive messages.
