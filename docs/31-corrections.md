# 31 — Lesson Corrections

**Status:** Implemented locally
**Last updated:** 2026-12-04
**Source:** lesson corrections, lesson score form and correction review

---

## Scope

M3-06 adds:

- Create a correction request for a lesson
- Mandatory correction reason
- Proposed lesson changes stored as JSON
- Pending correction list
- Approve or reject a request
- Decision note, decided by and decided at
- Correction history on lesson detail
- Direct correction by an authorized user with a reason
- Link from the score form to request a correction
- Corrections review screen

---

## Schema

`lesson_corrections` stores:

| Field | Purpose |
|---|---|
| `lesson_id` | Lesson being corrected |
| `requested_by` | User who raised the request |
| `reason` | Correction reason |
| `proposed` | JSON of proposed lesson fields |
| `status` | `pending`, `approved`, `rejected` |
| `decided_by`, `decided_at` | Decision trace |
| `decision_note` | Reviewer note |
| `period_month` | Reporting month |
| `created_at` | Request time |

Migration `0010_lucky_ironclad.sql` adds a unique `uuid` for public routes.

Proposed fields can include:

- Time start and end
- Attendance and absent reason
- Credit and credit hour
- Module and chapter
- Page range
- Checklist
- Grade
- Remarks

---

## API

```text
GET  /api/v1/corrections
GET  /api/v1/corrections/:uuid
POST /api/v1/lessons/:uuid/corrections
POST /api/v1/corrections/:uuid/approve
POST /api/v1/corrections/:uuid/reject
```

List filters:

- `status`
- `lessonUuid`
- `teacherUuid`
- `q`
- `page`, `perPage`

Create body:

```json
{
  "reason": "Skor asal tersilap",
  "proposed": {
    "grade": "B",
    "remarks": "Selepas semakan"
  }
}
```

Only one pending correction is allowed per lesson.

Approving a correction:

1. Applies the proposed fields to the lesson.
2. Writes `corrected_by`, `corrected_at` and `correction_reason`.
3. Marks the correction approved with the decision trace.

Rejecting a correction keeps the lesson unchanged.

---

## UI

- `/corrections` — review pending, approved and rejected requests
- `/lesson-score` — existing scores show **Request correction**
- `/lessons/:uuid` — correction history on lesson detail

The review screen shows the reason, proposed summary, requester and status.
Pending rows can be approved or rejected.

---

## Verification

Verified locally with a temporary lesson:

- Correction request creation
- Pending list
- Approve action
- Lesson updated with proposed grade and remarks
- Correction trace on lesson detail
- Second request and reject action
- Rejected request did not change the lesson
- Request correction button on the score form
- Correction review UI
- Approve action from the UI
- Browser console: zero errors

Temporary lesson, corrections and test admin were removed.

Checks:

```bash
npm run typecheck
npm test
npm run build
```

All pass.

---

## Pending

- Teacher 24-hour edit window
- Correction request permissions and teacher scoping
- Correction diff highlighting in the review screen
- Notification on approve or reject
- Audit log entries
- Credit reconciliation when a corrected lesson changes credit (M4)

---

## Known gaps

- Operations Admin can still correct a lesson directly from the score form.
- The review screen does not show a field-by-field diff yet.
- Teacher-submitted requests will need teacher access and own-class scoping.
- Correction credit changes are not reconciled against the credit ledger yet.
