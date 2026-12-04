# CQMS v3

Class Quality Management System for Celik Al-Quran.

- App: `https://app.celikquran.com`
- Stack: Cloudflare Workers + Pages, React + TypeScript + Vite, D1, R2
- Docs: [`docs/README.md`](./docs/README.md)
- UI reference: [`ui-mockup/index.html`](./ui-mockup/index.html)

## Requirements

- Node.js 20+
- npm 10+
- Cloudflare account with Wrangler access for deployment

## Install

```bash
npm install
```

## Local development

Start both the Worker API and the web SPA:

```bash
npm run dev
```

Or run them separately:

```bash
npm run dev:api
npm run dev:web
```

Local URLs:

- Web: `http://localhost:5177`
- API: `http://localhost:8177`
- Health: `http://localhost:8177/api/v1/health`

## Checks

```bash
npm run typecheck
npm test
npm run build
```

## Database

```bash
npm run db:generate
npm run db:migrate:local
```

## Migrate a single v2 user

```bash
npm run migrate:v2-user -- robotys@gmail.com
```

This copies the v2 bcrypt hash and assigns the matching v3 role. The first
successful login rehashes the password with PBKDF2.

## Migrate v2 teachers

```bash
npm run migrate:v2-teachers
```

Migrates teacher users, profiles, bank details, payout terms, schedule slots and
teacher roles. Use `-- --remote` for production D1.

## Migrate v2 students

```bash
npm run migrate:v2-students
```

Migrates packages, modules, students, profiles, classes, status history, opening
credit balances and booked schedule rows. Use `-- --remote` for production D1.

## Migrate v2 staff

```bash
npm run migrate:v2-staff
```

Migrates admin, root, sales and untyped users that have no teacher or student
record. Use `-- --remote` for production D1.

## Migrate v2 transactions

```bash
npm run migrate:v2-transactions
```

Migrates lessons, invoices, payments, receipts, manual payouts, cancellations,
lesson corrections, tickets and ticket messages. Use `-- --remote` for
production D1.

## Validate and reconcile

```bash
npm run migrate:v2-profile
npm run migrate:v2-validate
npm run migrate:v2-reconcile
```

`validate` runs the hard count and financial checks. `reconcile` compares
invoice, payment and payout totals by month.

## Full local dry run

```bash
npm run migrate:v2-dry-run -- --reset
```

Resets the local Miniflare D1 store, reapplies migrations, runs every v2
migration stage, validates, and reconciles. The full runbook, exclusions and
rollback plan are in [`docs/14-migration-cutover.md`](./docs/14-migration-cutover.md).

## Deploy to Cloudflare

Production resources use the `cqms-v3-live` prefix:

- Worker API: `cqms-v3-live-api`
- Pages project: `cqms-v3-live-web`
- D1: `cqms-v3-live-db`
- KV: `cqms-v3-live-sessions`
- R2: `cqms-v3-live-files`
- Queue: `cqms-v3-live-jobs`
- Dead-letter queue: `cqms-v3-live-jobs-dlq`

The GitHub Actions workflows are:

- `.github/workflows/deploy.yml` — deploy API and web on push to `main`
- `.github/workflows/migrate-db.yml` — apply production D1 migrations manually

Add these GitHub environment secrets under the `production` environment:

- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`

Apply migrations once before the first API deploy:

```bash
npm run db:migrate:prod
```

Local deploy commands:

```bash
npm run deploy:api
npm run deploy:web
```

`app.celikquran.com` must be attached to the Pages project, with a Worker route
for `app.celikquran.com/api/*` pointing at `cqms-v3-live-api`.

The Worker route is managed manually in Cloudflare because the GitHub Actions
API token does not have Zone Workers Routes permission.

If Pages asks for a CNAME, create:

| Type | Name | Target | Proxy |
|---|---|---|---|
| CNAME | `app` | `cqms-v3-live-web.pages.dev` | Proxied |
