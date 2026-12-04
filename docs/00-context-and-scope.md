# 00 — Context and Scope

**Status:** Settled direction, with TBD items marked
**Last updated:** 2026-12-02

---

## What CQMS is

CQMS is the operating system for Celik Al-Quran, a Quran-learning centre. It
manages the full lifecycle of a student and teacher relationship:

- Student registration and onboarding
- Teacher assignment and scheduling
- Class delivery and lesson scoring
- Student credit and package management
- Monthly invoicing, receipts and payment collection
- Manual teacher payout records
- WhatsApp notifications and broadcasts
- Operational and financial reporting
- Support tickets

The v3 domain is `app.celikquran.com`. The legacy v2 system remains at
`cqms.net` as an archive.

---

## Why v3 exists

CQMS v2 is a CodeIgniter 3 application with a large amount of real production
history. It works, but it has structural problems:

- Authorization can be bypassed.
- Credit balances are mutable and drift.
- Money is stored as float or decimal without a consistent rounding policy.
- Monthly jobs are publicly reachable URLs.
- There are no migrations, tests or reliable audit trails.
- Shared views and giant controllers make changes risky.
- The database contains mixed character sets and no foreign keys.

CQMS v3 is a clean rebuild on Cloudflare with a typed frontend, a Worker API,
D1, R2 and explicit business invariants.

---

## Users

The v3 access model is permission-based. The labels below are role templates,
not hard-coded authorization checks.

| User group | Main responsibilities |
|---|---|
| Super Admin | Full access, configuration, user and permission management; archived-data browsing is a post-launch feature |
| Operations / Admin | Students, teachers, classes, schedules, records |
| Finance | Invoices, receipts, payments, manual payouts |
| Teacher | Own classes, lesson scores, own schedule |
| Student / guardian | Own schedule, credits, invoices, progress |
| Support | Tickets, notifications, read-only operational views |
| Viewer / auditor | Read-only access to permitted areas |

A user may be granted access to a specific area without holding a broad role.
See [`04-access-control.md`](./04-access-control.md).

---

## Domain snapshot

| Concept | Meaning |
|---|---|
| Package | A purchased bundle of credits and credit hours |
| Mode | Class mode: `kbo`, `kbi`, `kbb` |
| Credit | The unit consumed by a lesson |
| Credit hour | The time value of a lesson; 0.5 for a 30-minute lesson in v2 |
| Lesson | A delivered class with attendance, score and module progress |
| Class | The ongoing student-teacher-module relationship |
| Invoice | A monthly amount owed by a student |
| Receipt | A payment recorded against an invoice |
| Payout | A manual payment record for a teacher |
| Carry-forward | Unused credit moved into the next month |
| Burn | An adjustment that removes unusable credit |

**Legacy fact:** v2 treats one lesson as `1` credit and `0.5` credit hour
(30 minutes). This should be verified against production data before the v3
data model is finalised. The model must support both values explicitly.

---

## Business cycle

The v2 monthly cycle, preserved as context:

1. **Month start:** generate credit and an invoice for every active student,
   unless an invoice has already been carried forward.
2. **During the month:** attendance deducts credit; absence is followed up;
   inactive students stop receiving credit; manual credit edits cascade to
   the invoice and receipt records.
3. **Payment:** finance records complete, partial or forward payment.
4. **Carry-forward:** unused credit moves to the next month.
5. **Manual payout:** finance records teacher payout outside CQMS and records
   the result in CQMS.

v3 must make each step explicit, auditable and idempotent.

---

## Scope

### In scope for v3

- Authentication and User Access Control
- User, role and permission administration
- Students, teachers, classes, schedules
- Lesson scoring, attendance, cancellation and correction
- Packages, credits and carry-forward
- Monthly invoices, receipts and payment reconciliation
- Billplz integration
- Manual teacher payouts
- WhatsApp notifications and broadcasts
- File uploads for payment proofs and documents
- Operational and financial reporting
- Support tickets
- Migration of all v2 data
- Full history kept in D1 at launch
- `cqms.net` kept as-is; access managed outside this project

### Deferred to post-launch

- 12-month live retention
- Monthly R2 archives
- Super Admin archive browsing
- Archive restore tooling

### Out of scope

- Automated payout calculation
- Payroll calculation for EPF, SOCSO or EIS
- Native mobile applications
- A public marketing website
- Reusing the abandoned `../cqms-v2` experiment
- Multi-factor authentication for launch
- Managing `cqms.net` access from the v3 project

### TBD

- Multi-centre or branch support
- Parent and student portal depth
- Refund and credit-note workflow
- Accounting-system integration
- Archive feature and archived-data search for launch
- Email provider and outbound email templates
- PDF generation service

---

## Success criteria

v3 is successful when:

1. Every active student and teacher can be migrated without manual repair.
2. A teacher can submit a lesson score in under 60 seconds.
3. Credit balance can always be reconstructed from the ledger.
4. Every invoice and receipt reconciles to a known total.
5. Unauthorized users cannot access or mutate restricted areas.
6. Every money and permission mutation has an audit trail.
7. D1 capacity is monitored while full history remains live.
8. Finance and operations can complete a full monthly cycle in v3.
9. All v2 data is migrated and reconciled.
10. `app.celikquran.com` becomes the system of record.

---

## Constraints

- Cloudflare Workers and Pages only for compute.
- D1 for live relational data.
- R2 for files, plus archives post-launch.
- React + TypeScript + Vite static SPA.
- No hashbang routing.
- Code and documentation in English.
- Input labels, button text and table column headers in English.
- Page titles aligned with sidebar navigation in English.
- Other titles, descriptions and semantic messages in Bahasa Melayu by default.
- English optional as a secondary message language.
- Email + password login with PBKDF2-HMAC-SHA-256 password hashing.
- Web uses an HttpOnly session cookie; iOS uses opaque bearer tokens.
- Both clients use the same API and permission model.
- No MFA for launch.
- Manual payout only.
- Drizzle ORM.
- No archive feature at launch; full history remains in D1.
- `cqms.net` access is outside this project's scope.

---

## Legacy problems that must not be repeated

- `security_checking()` returns true for any known logged-in group.
- OTP uses `LIKE %phone%`, plaintext codes and no expiry.
- Billplz secrets are hard-coded and TLS verification is disabled.
- CSRF is disabled.
- `encrypt_data()` is base64 of serialized data, not encryption.
- Credit balance is a mutable column.
- Cron endpoints are public.
- No foreign keys, migrations or tests.
- Mixed character sets and no consistent naming.

See [`15-security.md`](./15-security.md) and
[`14-migration-cutover.md`](./14-migration-cutover.md).
