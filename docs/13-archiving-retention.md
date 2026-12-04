# 13 — Archiving and Retention

**Status:** Deferred. No archive feature for launch.
**Last updated:** 2026-12-02

---

## Status

Archiving is **KIV**. It is not part of the launch scope.

At launch:

- Full history remains in D1.
- No monthly archive job runs.
- No archive browser is exposed.
- No live rows are deleted for retention.

The design below is retained for the post-launch archive feature. It is not a
launch commitment.

---

## Future policy

- D1 will keep **12 months** of live transactional data.
- Data older than the live window will be archived monthly.
- Reference data stays live.
- Archives will be read-only.
- Archived data will be browsable by Super Admin.
- Archived data will be restorable.
- The archive will also be backed up immutably.

The purpose is to keep live D1 small and fast without losing history.

---

## What stays live

- Users, roles, permissions
- Teachers and students
- Packages, modules, checklists
- Active classes and schedules
- Current settings
- Open invoices and unpaid balances
- Recent 12 months of transactional data
- Archive manifests and browse index

## What is archived

- Lessons
- Class cancellations
- Lesson corrections
- Credit ledger entries
- Invoices
- Invoice lines
- Payments
- Receipts
- Manual payouts and payout items
- Notifications
- Audit log
- Tickets and ticket messages

A table may be archived only if it has a `period_month` and no open workflow
depends on it.

---

## Monthly archive flow

Runs after the month is closed.

1. Determine the oldest month outside the 12-month window.
2. Check that the month is closed and has no unresolved exceptions.
3. Export each archivable table for that month.
4. Write an immutable copy to R2.
5. Load the month into the archive store used for browsing.
6. Compute row counts, financial totals and checksums.
7. Write `manifest.json`.
8. Verify the manifest against the exported data.
9. Mark the manifest `verified`.
10. Delete the month from live D1 in small batches.
11. Write an audit row and a cron log entry.

The job is idempotent. Re-running a verified month does not duplicate or delete
anything incorrectly.

---

## Manifest

```json
{
  "project": "cqms",
  "version": 3,
  "periodMonth": "2025-11",
  "createdAt": "2026-12-02T00:00:00Z",
  "format": "TBD",
  "tables": {
    "lessons": { "rows": 1234, "checksum": "sha256:..." },
    "invoices": { "rows": 456, "checksum": "sha256:..." },
    "payments": { "rows": 321, "checksum": "sha256:..." }
  },
  "totals": {
    "invoiceAmountSen": 12345600,
    "paymentAmountSen": 9876500,
    "creditDelta": -456
  },
  "objects": [
    "archives/2025/11/lessons.jsonl.gz",
    "archives/2025/11/invoices.jsonl.gz"
  ]
}
```

The manifest is stored in R2 and in `archive_manifests`.

---

## Future requirement — Super Admin archive browsing

When the archive is delivered:

- Super Admin can browse archived records in the app.
- The archive is read-only.
- Browsing must support filters by month, entity type, student, teacher,
  invoice, payment and payout.
- Archived records must be clearly labelled.
- No editing, deleting or money mutation from archived data.
- Every browse action is audited.

Proposed routes:

```text
/archives
/archives/2025-11
/archives/2025-11/lessons
/archives/2025-11/invoices
/archives/2025-11/payments
/archives/2025-11/payouts
```

Proposed API:

```text
GET /api/v1/archives
GET /api/v1/archives/:month
GET /api/v1/archives/:month/:entityType
GET /api/v1/archives/:month/:entityType/:entityId
```

All require `archives.browse`.

---

## Storage options

### Option A — Dedicated archive D1 + R2 backup (recommended)

A second D1 database, `cqms-archive`, holds archived months for direct SQL
browsing. R2 receives an immutable monthly export.

**Pros**

- Super Admin browsing uses the same query layer and API as live data.
- Fast filters, joins and counts.
- Simple to implement and operate.
- Easy to restore a month to live D1.
- No custom archive query engine.
- Fits CQMS's data volume comfortably.

**Cons**

- D1 storage and read cost.
- A single D1 database has a size limit; partition by year if needed.
- Archive schema must be migrated alongside live schema.
- Writes must be blocked at the application layer.
- Requires a second D1 binding and deployment configuration.

**Best when:** browsing is a first-class requirement and the team wants the
lowest implementation risk.

### Option B — Monthly SQLite files in R2

Each month is a self-contained SQLite database stored in R2. A read-only query
service opens the file to serve browse requests.

**Pros**

- Self-contained, portable, immutable.
- SQL-queryable with indexes.
- Small monthly files.
- Cheap long-term storage.
- Easy to hand to an external auditor.

**Cons**

- Workers cannot query SQLite from R2 directly; requires a Durable Object,
  SQLite WASM, or another query service.
- Memory and CPU limits.
- Cold-start and cross-month query complexity.
- More custom tooling.

**Best when:** you want immutable month-sized files and are willing to build a
query service.

### Option C — NDJSON/JSONL in R2 + search index

Store compressed records in R2 and keep a D1 index of searchable fields and
object locations.

**Pros**

- Simple export format.
- Cheap storage.
- Index enables fast lists and search.
- Immutable records.
- Streaming-friendly.

**Cons**

- Random access to compressed data is difficult.
- Cross-record queries are limited.
- Index duplicates data.
- Needs custom locator and fetch logic.
- Less natural for ad hoc reporting.

**Best when:** archives are mostly cold and browsing is limited to lists and
single-record detail.

### Option D — Parquet + query engine

Store columnar Parquet files in R2 and query them with an analytics engine or
Cloudflare R2 SQL, if available and suitable.

**Pros**

- Excellent compression and analytics performance.
- Good for large historical reports.
- Columnar reads reduce cost.

**Cons**

- Not ideal for transactional record browsing.
- Requires a query engine.
- Availability and tooling must be verified.
- More operational complexity.

**Best when:** analytics over many years matters more than record-level
browsing.

---

## Recommendation

Use **Option A: a dedicated archive D1 plus an immutable monthly R2 export**.

Reasons:

1. Super Admin browsing is a hard requirement.
2. The same API and query layer can serve live and archived data.
3. The data volume is small enough for D1.
4. It avoids building a custom SQLite or NDJSON query service.
5. R2 provides the immutable, portable backup.

Implementation notes:

- Bind `DB_ARCHIVE` alongside the live `DB` in the Worker.
- Partition by year only if the archive D1 approaches its size limit.
- Enforce read-only at the API layer.
- Deny all mutations in archive routes.
- Audit every archive read.
- Keep the monthly R2 manifest and checksums.
- Test restore from R2 into a staging D1.

---

## Verification

Before deleting live rows, verify:

- Row counts match source.
- Financial totals match source.
- Checksums match exported objects.
- Archive D1 totals match the R2 manifest.
- Foreign references resolve within the archive or to live reference data.
- Manifest is readable and complete.

If any check fails, stop. Do not delete.

---

## Restore

Restore must support:

- A full month into a staging D1.
- A selected table into a staging D1.
- A dry-run validation without writing.

Restore is a privileged operation:

- Permission: `archives.restore`
- Reason required
- Audit row
- Never restore directly into production without approval

---

## Reporting archived data

- Reports spanning more than 12 months use the archive D1.
- Archived results are labelled.
- Archive data is read-only.
- Exports are audited.
- R2 remains the source for restore and audit.

---

## Failure handling

- Retry transient R2 or D1 errors.
- Keep the month live until the archive is verified.
- Alert on failed archive jobs.
- Never delete a month if the manifest is missing or unverified.
- Record the failure in `STATUS.md` if it blocks release.

---

## Schedule

Proposed:

- Monthly close: first day of the month.
- Archive job: after close, during low traffic.
- Retention review: monthly.
- Restore test: quarterly.

---

## Open decisions

- Archive storage format: archive D1, SQLite-in-R2, NDJSON-in-R2, or Parquet.
- Whether to partition archive D1 by year.
- Retention period in R2.
- Legal retention requirements.
- Whether audit logs are archived with business data or separately.
- Whether archive objects are encrypted with a separate key.
- Who can approve a restore.
- Whether archive browsing needs full-text search.
