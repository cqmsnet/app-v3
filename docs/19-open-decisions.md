# 19 — Open Decisions

**Status:** Living decision log
**Last updated:** 2026-12-02

This file is the single place for decisions that are not yet settled. Do not
silently choose an option in code. Record it here first.

---

## Settled

| ID | Decision | Date |
|---|---|---|
| S-01 | v3 runs at `app.celikquran.com` | 2026-12-02 |
| S-02 | `cqms.net` stays as-is; its access is managed outside this project | 2026-12-02 |
| S-03 | `../cqms` is v2; `../cqms-v2` is abandoned and not a reference | 2026-12-02 |
| S-04 | Cloudflare Workers + Pages, React + TypeScript + Vite SPA | 2026-12-02 |
| S-05 | D1 for live data, R2 for files | 2026-12-02 |
| S-06 | History routing `/{segment1}/{segment2}`, no hashbang | 2026-12-02 |
| S-07 | Migrate all v2 data | 2026-12-02 |
| S-08 | No archive feature for launch; full history stays in D1 | 2026-12-02 |
| S-09 | Super Admin plus granular User Access Control | 2026-12-02 |
| S-10 | Archive browsing is deferred to post-launch | 2026-12-02 |
| S-11 | Login is email + password | 2026-12-02 |
| S-12 | No MFA for launch | 2026-12-02 |
| S-14 | Payout is manual only; no automated calculation | 2026-12-02 |
| S-15 | Code and docs in English only | 2026-12-02 |
| S-16 | Bahasa Melayu is the default language for titles, descriptions and semantic messages | 2026-12-02 |
| S-17 | Input labels, button text and column headers remain English | 2026-12-02 |
| S-28 | Page titles aligned with sidebar navigation remain English | 2026-12-02 |
| S-29 | UI baseline is locked in `docs/21-ui-design.md` and `ui-mockup/` | 2026-12-02 |
| S-30 | Brand icon is `docs/cqms-icon.png` | 2026-12-02 |
| S-31 | API framework is Hono | 2026-12-02 |
| S-32 | Web routing uses React Router history mode | 2026-12-02 |
| S-33 | Teacher statuses include `inactive` | 2026-12-03 |
| S-34 | Code/database uses English; UI displays `supervisor` as Penyelia | 2026-12-03 |
| S-35 | Teacher code is editable by Super Admin only | 2026-12-03 |
| S-36 | Teacher schedule uses 07:00–23:00, 30-minute slots; teachers may edit own schedule | 2026-12-03 |
| S-37 | Teacher bank details are migrated now | 2026-12-03 |
| S-18 | Money as integer sen; credit as append-only ledger | 2026-12-02 |
| S-19 | ORM is Drizzle ORM + Drizzle Kit | 2026-12-02 |
| S-20 | Archive and 12-month retention are KIV, post-launch | 2026-12-02 |
| S-21 | Dual-mode auth: web HttpOnly cookie, iOS opaque bearer tokens | 2026-12-02 |
| S-22 | Web session 12h idle / 7d absolute; admin-finance 30m / 8h | 2026-12-02 |
| S-23 | Access token 15m; refresh 30d rotated, 90d absolute | 2026-12-02 |
| S-24 | iOS uses first-party token endpoint now; OAuth 2.1 + PKCE later if needed | 2026-12-02 |
| S-25 | PBKDF2-HMAC-SHA-256, 100k iterations (Workers maximum), 16-byte salt, 32-byte key | 2026-12-04 |
| S-26 | Legacy bcrypt hashes are verified once on login, then rehashed with PBKDF2 | 2026-12-02 |
| S-27 | SPA list routes are plural; detail/edit/form routes are singular | 2026-12-05 |
| S-28 | New public IDs use `{3-char model prefix}-{uuidv7}`; existing UUIDs are retained | 2026-12-05 |
| S-29 | Model tables use `id`, indexed/FK columns, `data` JSON, `deleted_at`, `uuid` last | 2026-12-05 |
| S-30 | Soft delete applies to every table; no hard deletes | 2026-12-05 |
| S-31 | Controlled table rebuilds are allowed for the schema convention, with backup and validation | 2026-12-05 |
| S-32 | Migration engine changes must be non-destructive unless a migration is explicitly approved for rebuild | 2026-12-05 |

---

## Open

| ID | Question | Options | Proposed default | Impact | Related |
|---|---|---|---|---|---|
| D-07 | Payout workflow | Draft/submit/approve/paid, simpler | Draft → submitted → approved → paid | M6 | 10 |
| D-08 | Payments vs receipts | Separate tables, one table | Separate if receipt numbers are required | M5 | 03, 09 |
| D-09 | Invoice statuses | Unpaid/partial/paid/void, more | Unpaid/partial/paid/void/carried_forward | M5 | 09 |
| D-10 | Negative credit balance | Allow, reject | Reject unless explicit adjustment | M4 | 08 |
| D-11 | Credit effect of absence | Deduct, do not deduct | Policy review required | M3, M4 | 07, 08 |
| D-12 | Lesson edit window | 0h, 24h, 48h | 24h then correction request | M3 | 07 |
| D-13 | Billplz configuration | Sandbox/prod collections, callback | Separate per environment | M5 | 09 |
| D-14 | WhatsApp provider | Wabot, Meta Cloud API, other | Compare cost and reliability | M7 | 11 |
| D-15 | File upload method | Worker proxy, signed URL | Signed URL for large files | M5 | 12 |
| D-16 | Virus scanning | Provider, none | Required if files are public-facing | M5 | 12 |
| D-17 | Multi-centre support | Single centre, branches | Single centre first | M2 | 06 |
| D-18 | Student/guardian accounts | Student only, guardian, both | TBD | M1, M7 | 05, 06 |
| D-19 | Data retention and legal | 7 years, 10 years, indefinite | Finance policy review | Post-launch | 13 |
| D-20 | Backup and DR targets | RPO/RTO values | Daily backup, 24h RPO | M11 | 01, 15 |
| D-21 | PDF generation | Browser Run, library, external | Browser Run | M5 | 01 |
| D-22 | Email provider | Cloudflare, Resend, other | TBD | M7 | 11 |
| D-23 | Cutover date and sign-off | Date, approvers | Finance and owner sign-off | M9 | 14 |
| D-24 | Two-person control | Required, optional | Optional for launch | M6 | 04, 10 |
| D-29 | D1 capacity until archive | Monitor, partition, accelerate archive | Monitor and alert | Launch | 01, 13 |

---

## Deferred decisions

These belong to the post-launch archive feature.

| ID | Question | Options | Proposed default | Related |
|---|---|---|---|---|
| D-05 | Archive storage | Dedicated archive D1 + R2, SQLite-in-R2, NDJSON+index, Parquet | Archive D1 + R2 backup | 13 |
| D-06 | Archived-data browsing | In-app via archive D1, restore-only, external query | In-app read-only browser | 13, 17 |
| D-26 | Archive D1 partitioning | Single archive DB, per-year DB | Single first; partition if size requires | 13 |
| D-27 | Archive browse search | Filters only, full-text search | Filters first | 03, 13 |

---

## Outside project scope

| Item | Owner | Note |
|---|---|---|
| `cqms.net` access and lockdown | Project owner | Managed manually outside v3; v3 does not depend on it |

---

## Decision process

1. Add the question with an ID.
2. List options and impact.
3. Record the proposed default.
4. Get approval from the owner.
5. Move the item to **Settled** with the date.
6. Update the affected documents and `STATUS.md`.

A decision is not settled until it is written here and reflected in the area
document.
