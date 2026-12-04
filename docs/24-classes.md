# 24 — Classes

**Status:** Implemented locally
**Last updated:** 2026-12-03
**Source:** v2 class assignment, class profile, transfer and removal flows

---

## v2 findings

| Item | v2 reality |
|---|---:|
| Classes | 2,007 |
| Classes migrated | 2,006 (1 orphan skipped) |
| Active classes | 203 |
| Inactive classes | 835 |
| Removed classes | 968 |
| Students with an active class | 203 |
| Active students | 201 |

A student normally has one active class. The migrated data contains two
students with more than one active class, carried over from v2 and left for
manual review rather than silently deleted.

The v2 transfer flow marks the old class as removed, inserts a new class for the
new teacher, and updates the student's current teacher. v2 remarks use
`transfered from …` and `transfered to …`; v3 uses corrected English spelling
while keeping the same history model.

---

## Implemented scope

- Class directory with search and filters
- Create class with student, teacher, module and start date
- Class detail with student, teacher, module and remarks
- Student class history
- Recent lessons for the class
- Weekly schedule summary for the class
- Transfer class to another teacher
- End class with a reason
- Automatic current-teacher update on the student
- Weekly slot cleanup on transfer and end
- Class migration from v2
- Links from Student 360 class history to class detail

---

## Schema additions

| Table / field | Purpose |
|---|---|
| `classes.remarks` | Transfer, end and manual notes |
| `classes.transferred_from_teacher_id` | Source teacher on the new class |
| `classes.transferred_to_teacher_id` | Destination teacher on the old class |
| `classes.legacy_id` | v2 class ID |
| `classes.started_at` | Class start date |
| `classes.ended_at` | Transfer or end timestamp |

Migration: `0008_milky_silver_samurai.sql`.

---

## API

```text
GET    /api/v1/classes
GET    /api/v1/classes/options
POST   /api/v1/classes
GET    /api/v1/classes/:uuid
POST   /api/v1/classes/:uuid/transfer
POST   /api/v1/classes/:uuid/end
```

All routes require authentication and Operations Admin access, with Super Admin
bypass.

Filters:

- `q` — student name, teacher name or teacher code
- `status` — `active`, `rescheduled`, `inactive`, `removed`
- `teacherUuid`
- `studentUuid`
- `page`, `perPage`

Create body:

```json
{
  "studentUuid": "…",
  "teacherUuid": "…",
  "moduleId": 20,
  "startedAt": "2026-12-03",
  "remarks": "Optional note"
}
```

Transfer body:

```json
{
  "teacherUuid": "…",
  "moduleId": 20,
  "startedAt": "2026-12-03",
  "remarks": "Optional note"
}
```

End body:

```json
{
  "reason": "Student completed the module",
  "endedAt": "2026-12-03T10:00:00.000Z"
}
```

---

## UI

- `/classes` — directory, search, status and teacher filters
- `/classes/new` — create class
- `/classes/:uuid` — class detail, transfer and end actions

The detail screen shows:

- Student, teacher, module and chapter
- Start and end dates
- Remarks
- All classes for the student
- Recent lessons for this class

Student 360 links each class row to `/classes/:uuid`.

---

## Business rules

- Class statuses: `active`, `rescheduled`, `inactive`, `removed`.
- A student may have only one `active` class at a time.
- Creating a class for a student with an active class returns
  `ACTIVE_CLASS_EXISTS` and asks the operator to use transfer instead.
- Only an active teacher can receive a class.
- A class belongs to exactly one student and one teacher.
- A class may have a module assigned.
- Transfer closes the old class:
  - status becomes `removed`
  - `ended_at` is set
  - `transferred_to_teacher_id` records the new teacher
  - remarks append the destination teacher code
- Transfer creates a new active class:
  - `transferred_from_teacher_id` records the old teacher
  - remarks start with the source teacher code
  - module and start date may be changed
- Ending a class:
  - status becomes `removed`
  - `ended_at` is set
  - remarks append the reason
  - the student's current teacher is cleared when no other active class exists
- Historical lessons remain linked to the class and teacher that produced them.
- Removing or ending a class never deletes lessons.

---

## Verification

Verified locally with a temporary student and two temporary classes:

- Class list and filters
- Class options
- Create class
- Duplicate active class rejection
- Class detail
- Transfer class
- Old-class removal and new-class creation
- Student current-teacher update
- End class
- End non-active class rejection
- Student class history after transfer and end

Temporary test users, students and classes were removed after verification.

Checks:

```bash
npm run typecheck
npm test
npm run build
```

All pass. The API build emits the existing Wrangler warning about multiple
environments; it is harmless.

---

## Pending

- Edit class without transfer
- Bulk class assignment
- Audit log entries for create, transfer and end
- Class reports (M2-06)
- Lesson creation and scoring (M3)
- Full permission matrix enforcement (M1-02)

---

## Known gaps

- The create form lists all active students, including students who already
  have an active class. The API rejects those with a clear message, but the
  form could filter or annotate them.
- Two migrated students have more than one active class and need manual review.
- Transfer and end do not yet write audit log rows.
- Transferring or ending a class removes its weekly slots. The operator must
  assign slots again on the new teacher's timetable. See
  [`25-schedules.md`](./25-schedules.md).
