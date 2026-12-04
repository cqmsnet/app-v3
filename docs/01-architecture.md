# 01 — Architecture

**Status:** Settled stack, proposed implementation details
**Last updated:** 2026-12-02

---

## Stack

| Layer | Decision | Status |
|---|---|---|
| Domain | `app.celikquran.com` | Settled |
| Legacy archive | `cqms.net` for v2 | Settled |
| Compute | Cloudflare Workers + Pages | Settled |
| Frontend | React + TypeScript + Vite | Settled |
| UI baseline | `docs/21-ui-design.md` and `ui-mockup/` | Locked |
| Frontend delivery | Static SPA on Cloudflare Pages | Settled |
| Backend | Worker API | Settled |
| Database | Cloudflare D1 | Settled |
| File storage | Cloudflare R2 | Settled |
| Authentication | Web HttpOnly cookie; iOS opaque bearer tokens | Settled |
| Auth sessions | D1 `auth_sessions`; optional KV cache | Settled |
| Background jobs | Cloudflare Queues | Proposed |
| Scheduling | Cloudflare Cron Triggers | Proposed |
| ORM / migrations | Drizzle ORM + Drizzle Kit | Settled |
| API framework | Hono | Settled |
| Validation | Zod | Settled |
| Routing | React Router, browser history | Settled |
| Data fetching | TanStack Query | Proposed |
| UI styling | Locked mockup CSS tokens and components | Settled |
| Component library | Tailwind / shadcn/ui | Not adopted |
| Tests | Vitest, plus Worker integration tests | Settled for domain tests |
| Language | TypeScript strict | Settled |

Any proposed item can be changed through `19-open-decisions.md`.

---

## Topology

```text
Browser
  |
  | HTTPS
  v
Cloudflare Pages
  static SPA: React + TypeScript + Vite
  history fallback to index.html
  |
  | same-origin /api/v1/*
  v
Cloudflare Worker
  API, authentication, authorization, business rules
  |
  +--> D1: live relational data, full history at launch
  +--> KV: sessions and short-lived cache
  +--> R2: files, payment proofs, backups
  +--> Queues: WhatsApp and notifications
  +--> Cron Triggers: monthly close and reminders

Post-launch
  |
  +--> Archive Explorer
        read-only browser over archived data
        backed by R2 objects plus a searchable archive index
```

The archive explorer and monthly archive jobs are deferred. They are not part of
the launch architecture. Full history remains in D1 at launch.

### Runtime boundaries

- The SPA contains presentation, routing, form state and message rendering.
- The Worker owns authentication, authorization, validation, business rules,
  persistence and audit.
- The SPA must never be trusted for authorization.
- Business calculations that affect money or credit belong on the server and
  should be expressed as pure functions where practical.
- D1 is the only source of live relational truth.

---

## Repository layout

Proposed monorepo layout:

```text
/
  apps/
    web/                 React + Vite SPA
    api/                 Cloudflare Worker API
  packages/
    domain/              Pure business functions and types
    db/                  Drizzle schema and migrations
    shared/              Shared types, schemas, constants
  docs/                  This documentation set
  package.json
  tsconfig.json
```

Rules:

- Add a module by adding files, not by editing shared files unnecessarily.
- Domain functions must not import D1, R2, KV or HTTP code.
- API route handlers are thin: validate, authorize, call domain/service, persist.
- Database access belongs in repositories or query modules.

---

## Environments

| Environment | Purpose | Resources |
|---|---|---|
| Development | Local and shared dev | `cqms-dev` D1, KV, R2 |
| Staging | Pre-production verification | `cqms-staging` D1, KV, R2 |
| Production | Live `app.celikquran.com` | `cqms-v3-live-db`, `cqms-v3-live-sessions`, `cqms-v3-live-files`, `cqms-v3-live-jobs` |

Rules:

- Never share D1, KV or R2 between environments.
- Secrets are configured per environment.
- Migrations run in order: development, staging, production.
- Production data must never be copied into development without anonymisation.

---

## Application structure

Proposed feature-oriented structure:

```text
apps/api/src/
  routes/
  middleware/
  services/
  repositories/
  jobs/
  lib/

packages/domain/src/
  access/
  credits/
  billing/
  lessons/
  payouts/
  validation/

packages/db/src/
  schema/
  migrations/
  seeds/
```

Feature areas should align with the documents in `docs/`.

---

## Archive browsing — deferred

**Status:** Post-launch. No archive feature at launch.

Super Admin will be able to browse archived data without restoring the entire
month.

Proposed future architecture:

- Canonical archive written to R2 as immutable monthly objects with a manifest.
- A searchable archive index in D1 containing month, entity type, entity ID,
  key display fields, object key and record locator.
- Archive Explorer API reads the index for lists and searches, then fetches the
  matching record from R2.
- All archive routes are read-only and require `archives.browse`.
- Archived results are clearly labelled and cannot be edited.

The final archive format and index design are deferred. See
[`13-archiving-retention.md`](./13-archiving-retention.md) and
[`19-open-decisions.md`](./19-open-decisions.md).

---

## Request flow

1. The client calls `/api/v1/...` with either a session cookie or a bearer token.
2. Worker auth adapter resolves the web session or native token.
3. Worker validates origin, CSRF (cookie only) and token expiry.
4. Worker resolves the user's effective permissions.
5. Worker validates input.
6. Worker executes the domain operation.
7. Worker writes to D1, plus audit row and idempotency guard.
8. Worker returns a stable JSON response.
9. The SPA or iOS app renders or refetches.

---

## Background work

Use Cloudflare Queues for:

- WhatsApp delivery and retries
- Notification fan-out
- Large report generation
- Email delivery, if added

Use Cron Triggers for:

- Monthly invoice and credit generation
- Monthly close
- Reminder schedules

Post-launch:

- Monthly archive job
- Archive verification
- Retention cleanup

Cron and Queue handlers must not be exposed as public HTTP endpoints.

---

## Observability

Proposed:

- Cloudflare Workers Logs and Tail for runtime logs.
- Request ID on every API request and response.
- Structured JSON logs with user ID, route, result and duration.
- Error tracking through a dedicated provider, TBD.
- Audit log in D1 for business events.
- Alert on failed cron, queue backlog and elevated 5xx rate.

---

## Backup and recovery

| Asset | Method | Frequency |
|---|---|---|
| D1 | Export to R2 | Daily |
| R2 files | R2 versioning or replication | TBD |
| Monthly archive | Immutable object + manifest (post-launch) | Monthly |
| Configuration | Infrastructure as code / secrets inventory | On change |

Restore must be tested, not assumed. See
[`13-archiving-retention.md`](./13-archiving-retention.md).

---

## Deployment

Production:

- Cloudflare Pages hosts the SPA from `apps/web` (`cqms-v3-live-web`).
- `wrangler deploy --env production` deploys the Worker from `apps/api`
  (`cqms-v3-live-api`).
- D1 migrations run as a separate, manually approved GitHub Actions workflow.
- GitHub Actions deploys on push to `main` only.
- The production GitHub environment requires reviewer approval.
- Pages deployments record the commit SHA.

Workflows:

- `.github/workflows/deploy.yml`
- `.github/workflows/migrate-db.yml`

Routing:

- `app.celikquran.com` serves the Pages SPA.
- `app.celikquran.com/api/*` routes to the API Worker.
- The Worker route is managed manually in Cloudflare because the deployment
  token does not have Zone Workers Routes permission.

---

## Open decisions

- Session storage: KV only, or D1-backed sessions.
- D1 capacity monitoring until the archive is delivered.
- Archive format and archive-index design, post-launch.
- Queue vs direct Worker call for notifications.
- Error tracking provider.
- PDF generation approach.
- Whether staged environments use separate Cloudflare accounts.
