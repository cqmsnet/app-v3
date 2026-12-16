# CQMS v3

**Class Quality Management System** for Celik Al-Quran.

- Domain: `https://app.celikquran.com`
- Legacy archive: `https://cqms.net` (v2 system)
- Version: 3
- Repository: `cqmsnet/app-v3`
- Documentation language: English only
- Application default language: Bahasa Melayu for messages
- Input labels, buttons and column headers: English

This repository is a rebuild of CQMS v2. It is not an in-place upgrade of the
CodeIgniter application.

`cqms.net` remains the v2 archive with its current access model. Its access
policy is managed outside this project. `app.celikquran.com` is the v3
application and system of record after cutover.

Archiving is **deferred**. v3 launch has no archive feature. Full history stays
in D1 until the archive is delivered post-launch.

---

## Read these first

1. [`STATUS.md`](./STATUS.md) — current work, next items, blockers.
2. [`19-open-decisions.md`](./19-open-decisions.md) — decisions still required.
3. [`18-roadmap.md`](./18-roadmap.md) — phases, deliverables, dependencies.
4. [`00-context-and-scope.md`](./00-context-and-scope.md) — product context and scope.

`STATUS.md` is the live dashboard. Every development session should read it
first and update it last.

---

## Document map

| File | Area |
|---|---|
| [`00-context-and-scope.md`](./00-context-and-scope.md) | Product context, users, scope, success criteria |
| [`01-architecture.md`](./01-architecture.md) | Cloudflare topology, stack, environments, deployment |
| [`02-routing-and-api.md`](./02-routing-and-api.md) | SPA routing and Worker API conventions |
| [`03-data-model.md`](./03-data-model.md) | Entities, relationships, data conventions |
| [`04-access-control.md`](./04-access-control.md) | Super Admin, permissions, roles, scopes |
| [`05-authentication.md`](./05-authentication.md) | Login, web sessions, iOS tokens, password hashing, recovery |
| [`06-people-classes-schedule.md`](./06-people-classes-schedule.md) | Students, teachers, classes, schedules |
| [`07-lessons.md`](./07-lessons.md) | Lesson scoring, attendance, cancellation, correction |
| [`08-packages-and-credits.md`](./08-packages-and-credits.md) | Packages, credit ledger, carry-forward |
| [`09-invoices-receipts-payments.md`](./09-invoices-receipts-payments.md) | Billing, receipts, Billplz, reconciliation |
| [`10-payouts-manual.md`](./10-payouts-manual.md) | Manual payout records and approval |
| [`11-whatsapp-notifications.md`](./11-whatsapp-notifications.md) | WhatsApp templates, queue, notifications |
| [`12-files-and-r2.md`](./12-files-and-r2.md) | Uploads, storage, access, retention |
| [`13-archiving-retention.md`](./13-archiving-retention.md) | Deferred archive design (post-launch) |
| [`14-migration-cutover.md`](./14-migration-cutover.md) | v2 data migration, validation, cutover |
| [`15-security.md`](./15-security.md) | Threat model, controls, secrets, audit |
| [`16-i18n.md`](./16-i18n.md) | Bahasa Melayu messages, English labels |
| [`17-reporting.md`](./17-reporting.md) | Dashboards, finance reports, exports |
| [`18-roadmap.md`](./18-roadmap.md) | Phases, deliverables, acceptance criteria |
| [`19-open-decisions.md`](./19-open-decisions.md) | Decision log and unresolved questions |
| [`20-glossary.md`](./20-glossary.md) | Terms, abbreviations, Malay/English mapping |
| [`21-ui-design.md`](./21-ui-design.md) | Locked UI baseline: screens, tokens, components, language |
| [`22-teachers.md`](./22-teachers.md) | Teachers feature, schedule, invite flow, v2 migration |
| [`23-students.md`](./23-students.md) | Students, Student 360, status history, v2 migration |
| [`24-classes.md`](./24-classes.md) | Classes, transfer, end-class flow, v2 migration |
| [`25-schedules.md`](./25-schedules.md) | Teacher availability, class slot assignment, conflict rules |
| [`26-reports.md`](./26-reports.md) | Live dashboard, people and class reports, data-health checks |
| [`27-lessons.md`](./27-lessons.md) | Lesson list, detail, create and correction API |
| [`28-today-classes.md`](./28-today-classes.md) | Today's classes, score status and daily progress |
| [`29-lesson-score.md`](./29-lesson-score.md) | Lesson score form, prefill, checklist and correction flow |
| [`30-cancellations-and-reschedules.md`](./30-cancellations-and-reschedules.md) | Cancellations, follow-up and reschedule replacement |
| [`31-corrections.md`](./31-corrections.md) | Correction requests, review, approve and reject |
| [`32-lesson-history.md`](./32-lesson-history.md) | Lesson history, summary totals and lesson detail |
| [`33-packages-and-credits.md`](./33-packages-and-credits.md) | Packages, credit ledger, grants, carry-forward and reconciliation |
| [`34-invoice-generation.md`](./34-invoice-generation.md) | Monthly invoice generation, snapshots and invoice lines |
| [`35-invoice-list-detail.md`](./35-invoice-list-detail.md) | Invoice list, summary, detail, payments and void flow |
| [`36-payments-receipts-billplz.md`](./36-payments-receipts-billplz.md) | Manual payments, proof upload, receipts, Billplz, reconciliation and finance reports |
| [`37-manual-payouts.md`](./37-manual-payouts.md) | Manual payout records, workflow, proofs, reports and teacher self-view |
| [`38-whatsapp-notifications.md`](./38-whatsapp-notifications.md) | WhatsApp provider, templates, queue, triggers, broadcasts and consent |
| [`39-reports-exports-tickets.md`](./39-reports-exports-tickets.md) | Dashboard KPIs, operational and finance reports, CSV exports, operations health and tickets |
| [`40-public-payment-bayarcash.md`](./40-public-payment-bayarcash.md) | Public student payment page, public receipt page, signed links, BayarCash FPX intents and callback handling |
| [`STATUS.md`](./STATUS.md) | Live progress dashboard |
| [`../ui-mockup/index.html`](../ui-mockup/index.html) | Static UI mockup: welcome, login, Super Admin, student, class reports, lesson score |

---

## Settled decisions

| Area | Decision |
|---|---|
| Domain | v3 runs at `app.celikquran.com` |
| v2 archive | `cqms.net` remains as-is; access is managed outside this project |
| Legacy naming | `../cqms` is v2. `../cqms-v2` is an abandoned experiment and is not a reference. |
| Compute | Cloudflare Workers + Cloudflare Pages |
| Frontend | React + TypeScript + Vite, static SPA |
| Web routing | React Router history mode |
| Backend | Worker API |
| API framework | Hono |
| Database | Cloudflare D1 |
| ORM | Drizzle ORM + Drizzle Kit |
| UI baseline | `docs/21-ui-design.md` and `ui-mockup/` |
| File storage | Cloudflare R2 |
| Routing | Browser history routing `/{segment1}/{segment2}`, no hashbang |
| Data migration | Migrate all v2 data |
| Live retention | Deferred — no archive feature for launch |
| Archiving | Deferred — post-launch |
| Archive browsing | Deferred — post-launch |
| Access model | Super Admin plus granular User Access Control |
| Login | Email + password |
| Auth transport | Web: HttpOnly cookie; iOS: opaque bearer tokens |
| Web session | 12h idle / 7d absolute; admin-finance 30m / 8h |
| Native tokens | Access 15m; refresh 30d rotated, 90d absolute |
| iOS protocol | First-party token endpoint now; OAuth 2.1 + PKCE later if needed |
| Password hashing | PBKDF2-HMAC-SHA-256, 100k iterations, 16-byte salt, 32-byte key |
| Legacy hashes | Verify bcrypt once on login, then rehash with PBKDF2 |
| MFA | Not required for launch |
| Payout | Manual only; no automated payout calculation |
| Online payments | BayarCash API v3, FPX Personal Banking (channel 1); Billplz retired for new payments |
| Code and docs | English only |
| App labels | Input labels, button text and column headers always English |
| Navigation-aligned page titles | English, matching the sidebar item |
| Other titles and descriptions | Bahasa Melayu by default |
| Semantic messages | Bahasa Melayu by default; English optional |

---

## Documentation rules

### Decision labels

Every non-trivial statement is classified:

- **Settled** — agreed and binding.
- **Proposed** — recommended default, not yet approved.
- **TBD** — decision required, recorded in `19-open-decisions.md`.
- **Legacy fact** — observed in v2, not automatically a v3 rule.

Do not silently turn a proposal into a decision. Record the change in
`19-open-decisions.md` and update `STATUS.md`.

### Repository workflow

- Do not commit, push or deploy unless the project owner explicitly instructs it.
- The default is to make the requested changes and leave them uncommitted for review.
- When deployment is requested, use the documented production workflow.

### Engineering rules

- Money is stored as integer sen. Never use floating point for money.
- Credit is append-only. Balances are derived from ledger entries.
- Time is stored in UTC, ISO 8601. Display in `Asia/Kuala_Lumpur`.
- Internal integer IDs are used for joins. UUIDs are used in public URLs.
- Every money or credit mutation has an idempotency key and an audit row.
- Authorization is capability-based and deny-by-default.
- Secrets live in Cloudflare secrets, never in source.
- Cron and Queue handlers do not expose public HTTP routes.
- Every archive operation is verified before live rows are deleted.

### Legacy context

The v2 application at `../cqms` is a CodeIgniter 3 / PHP / MySQL system. It
contains valuable business context and production history, but its
architecture and several of its financial behaviours must not be copied.

`cqms.net` remains available as the v2 archive. It is not the v3 system of
record after cutover.

The abandoned experiment at `../cqms-v2` must not be used as a reference and
must not be revived.

---

## Updating documentation

- Update `STATUS.md` at the start and end of every session.
- Add or change decisions in `19-open-decisions.md`.
- Update the relevant area document when behaviour changes.
- Keep the roadmap stable; update it only when scope or sequencing changes.
- Do not store credentials, API keys, customer data or production dumps in
  this repository.
