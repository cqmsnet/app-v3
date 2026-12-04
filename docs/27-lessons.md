# 27 — Lessons API

**Status:** Implemented locally — API foundation
**Last updated:** 2026-12-03
**Source:** v2 lesson score form, lesson model and v3 lesson schema

---

## Scope

M3-01 establishes the lesson record and API:

- List lessons with filters
- Lesson detail
- Create a lesson record
- Correct a lesson with a mandatory reason
- Duplicate protection per class and date
- Date, time and page-range validation
- Correction trace fields

The lesson score form and prefill are documented in
[`29-lesson-score.md`](./29-lesson-score.md).

---

## Schema

The existing `lessons` table is used. No schema change was needed.

Key fields:

| Field | Purpose |
|---|---|
| `class_id`, `teacher_id`, `student_id` | Source class and people |
| `date`, `period_month` | Malaysia lesson date and month |
| `time_start`, `time_end` | Lesson time |
| `attended`, `absent_reason` | Attendance outcome |
| `credit`, `credit_hour` | Consumed credit and time value |
| `module_name`, `chapter` | Snapshot of module progress |
| `page_from`, `page_to` | Page range |
| `checklist` | Structured checklist JSON |
| `grade` | `A`, `B` or `C` |
| `remarks` | Teacher notes |
| `created_by`, `created_at` | Creation trace |
| `corrected_by`, `corrected_at`, `correction_reason` | Correction trace |
| `legacy_id` | Reserved for v2 migration |

`lesson_corrections` and `class_cancellations` remain for later phases.

---

## API

```text
GET   /api/v1/lessons
GET   /api/v1/lessons/:uuid
POST  /api/v1/lessons
PATCH /api/v1/lessons/:uuid
```

All routes require authentication and Operations Admin access, with Super Admin
bypass.

List filters:

- `q` — student name, teacher name, teacher code or module
- `studentUuid`
- `teacherUuid`
- `classUuid`
- `month` — `YYYY-MM`
- `from`, `to` — `YYYY-MM-DD`
- `grade` — `A`, `B`, `C`
- `attended` — `true` or `false`
- `page`, `perPage`

Create body:

```json
{
  "classUuid": "…",
  "date": "2026-12-03",
  "timeStart": "10:00",
  "timeEnd": "10:30",
  "attended": true,
  "credit": 1,
  "moduleName": "Al Quran",
  "chapter": "Bacaan Al-Quran",
  "pageFrom": 1,
  "pageTo": 2,
  "checklist": "{\"Bacaan\":\"yes\"}",
  "grade": "A",
  "remarks": "Bacaan baik."
}
```

Correction body:

```json
{
  "grade": "B",
  "remarks": "Pembetulan selepas semakan.",
  "correctionReason": "Skor asal tersilap."
}
```

---

## Validation

- Lesson date must be a real date and not after today in Malaysia.
- Start and end times must both be present, valid and ordered.
- Page range must be complete and `pageTo` must not be below `pageFrom`.
- Credit must be a non-negative integer.
- Credit hour defaults to `credit / 2` when omitted.
- Class must exist and be active.
- Student and teacher must be active.
- One lesson per class per date.
- Correction requires a reason.

Module name and chapter default to the class module when omitted.

---

## Verification

Verified locally with a temporary student, class and lesson:

- Empty lesson list
- Future date rejection
- Invalid time rejection
- Invalid page-range rejection
- Lesson creation
- Duplicate class/date rejection
- List filter by class and month
- Lesson detail
- Correction update
- Correction trace fields
- Correction without reason rejection

Temporary test users, students, classes and lessons were removed.

Checks:

```bash
npm run typecheck
npm test
npm run build
```

All pass.

---

## Pending

- Credit-ledger deduction and reversal (M4)
- Attendance, absence and cancellation (M3-04)
- Reschedule flow (M3-05)
- Correction request and approval (M3-06)
- Lesson history and reports (M3-07)
- Teacher self-service access and own-class scoping
- v2 lesson migration
- Notification queue on score submission

---

## Known gaps

- Lesson creation does not deduct credit yet because the append-only credit
  service is part of M4.
- The API is currently Operations Admin only. Teacher access will be added with
  the score form.
- Corrections are applied directly by Operations Admin. The request/approval
  flow is M3-06.
- One lesson per class per date is enforced. Multiple lessons per day are an
  open decision.
- Lesson history is not migrated from v2 yet.
