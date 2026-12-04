# 25 — Schedules

**Status:** Implemented locally
**Last updated:** 2026-12-03
**Source:** v2 `teacher_schedule`, teacher availability and admin timetable

---

## v2 findings

| Item | v2 reality |
|---|---:|
| `teacher_schedule` rows | 2,132 |
| Blocked slots | 1,584 |
| Assigned slots | 548 |
| Booked class schedules migrated | 398 |
| Students with a booked slot | 189 |
| Teachers with a booked slot | 27 |
| Slot length | 30 minutes |
| Operating window | 07:00–23:00 |
| Days | Monday–Sunday |

v2 stores one row per teacher/day/time. A blocked row uses
`student_id = 'block'`; an assigned row stores the student. v3 splits this into:

| v2 | v3 |
|---|---|
| `student_id = 'block'` | `teacher_slots` with `blocked` |
| Student assigned | `class_schedules` |
| Empty/available | `teacher_slots` available |

---

## Implemented scope

- Teacher weekly availability grid
- Available and blocked slot toggling
- Class assignment to a teacher slot
- Duplicate teacher-slot prevention
- Duplicate student-slot prevention
- Blocked-slot prevention
- Active-class requirement
- Remove an assignment
- Student and class links from a booked slot
- Weekly schedule on class detail
- Class schedule cleanup when a class is transferred or ended
- v2 booked schedule migration

---

## Schema

| Table | Purpose |
|---|---|
| `teacher_slots` | Weekly teacher availability: `available` or `blocked` |
| `class_schedules` | Weekly booked slot linked to a class, teacher and student |

Indexes:

- `teacher_slots` unique on teacher, day and start time
- `class_schedules` unique on teacher, day and start time
- `class_schedules` unique on student, day and start time
- `class_schedules` indexed by class

No schema change was needed for M2-04.

---

## API

```text
GET    /api/v1/teachers/:uuid/schedule
PUT    /api/v1/teachers/:uuid/schedule/:day/:startTime
POST   /api/v1/schedules
DELETE /api/v1/schedules/:uuid
```

All routes require authentication and Operations Admin access, with Super Admin
bypass.

Assign body:

```json
{
  "teacherUuid": "…",
  "studentUuid": "…",
  "day": "monday",
  "startTime": "07:00"
}
```

`PUT` body:

```json
{
  "status": "available"
}
```

or:

```json
{
  "status": "blocked"
}
```

---

## UI

- `/teachers/:uuid/schedule` — weekly availability and class assignment
- `/classes/:uuid` — weekly schedule for the class

Teacher schedule behaviour:

1. Click any slot to select it.
2. Available slot: choose a student and press **Assign student**.
3. Available slot: press **Block slot** to make it unavailable.
4. Blocked slot: press **Unblock slot**.
5. Booked slot: view the student, open the class, or remove the assignment.

The class detail screen shows all weekly slots for the class and links back to
the teacher schedule.

---

## Business rules

- Slots are 30 minutes, from 07:00 to 23:00.
- Valid start times are on the hour and half hour.
- A student must have an active class with the selected teacher.
- Inactive teachers and inactive students cannot be scheduled.
- A blocked teacher slot cannot receive a class.
- The same teacher cannot have two classes in the same slot.
- The same student cannot have two classes at the same time.
- Removing an assignment frees the slot immediately.
- Transferring a class removes its old weekly slots. The operator reassigns the
  new class on the new teacher's timetable.
- Ending a class removes its weekly slots.
- Historical lessons are not affected by schedule removal.

---

## Verification

Verified locally with a temporary student and class:

- Teacher schedule detail
- Available and blocked slot counts
- Invalid start time rejection
- Blocked slot rejection
- Missing active class rejection
- Assign class to slot
- Duplicate teacher-slot rejection
- Class detail weekly schedule
- Teacher detail schedule enrichment with student name and class UUID
- Remove assignment
- Transfer class clears old weekly slots
- End class clears weekly slots
- Reassign after transfer

Temporary test users, students, classes and schedules were removed.

UI smoke test:

- Logged in as Super Admin
- Opened teacher schedule
- Selected an available slot
- Selected a blocked slot
- Selected a booked slot
- Opened the booked class detail
- Confirmed zero browser console errors

Checks:

```bash
npm run typecheck
npm test
npm run build
```

All pass.

---

## Pending

- Teacher self-service schedule editing
- Drag-and-drop slot assignment
- Move an assignment without removing it
- Recurring schedule patterns
- Schedule history and audit rows
- Conflict report across all teachers
- Public or teacher-facing timetable print view
- Full permission matrix enforcement (M1-02)

---

## Known gaps

- Transferring a class does not carry weekly slots to the new teacher. This is
  deliberate to avoid creating conflicts; the operator reassigns them.
- Schedule changes do not write audit-log rows yet.
- The grid shows one student per slot, matching v2. Group classes will need a
  separate model.
