# 30 — Cancellations and Reschedules

**Status:** Implemented locally
**Last updated:** 2026-12-04
**Source:** class cancellations, today's classes and weekly schedules

---

## Scope

M3-04 and M3-05 add:

- Record a cancelled class without deleting history
- Cancel by student, teacher or centre
- Reason and follow-up notes
- Optional new date and time for a reschedule
- Cancellation list and detail
- Cancelled and rescheduled status in Today's Classes
- Replacement class shown on its new date
- Link from Today's Classes to the cancellation form
- Edit an existing cancellation and follow-up status

---

## Schema

`class_cancellations` stores:

| Field | Purpose |
|---|---|
| `class_id`, `date` | Original class occurrence |
| `canceled_by` | `student`, `teacher` or `centre` |
| `reason` | Cancellation reason |
| `new_date`, `new_time` | Replacement slot when rescheduled |
| `status` | `pending`, `rescheduled` or `closed` |
| `follow_up_at`, `follow_up_remarks` | Follow-up record |
| `created_by`, `created_at` | Audit |

Migration `0009_famous_slipstream.sql` adds a unique index on
`class_id + date`.

A cancellation cannot be created if:

- the class is not active
- a lesson already exists for that class and date
- a cancellation already exists for that class and date

---

## API

```text
GET   /api/v1/cancellations
GET   /api/v1/cancellations/:uuid
POST  /api/v1/cancellations
PATCH /api/v1/cancellations/:uuid
```

List filters:

- `q`
- `classUuid`
- `studentUuid`
- `teacherUuid`
- `status`
- `month`
- `from`, `to`
- `page`, `perPage`

Create body:

```json
{
  "classUuid": "…",
  "date": "2026-12-04",
  "canceledBy": "student",
  "reason": "Urusan keluarga",
  "newDate": "2026-12-05",
  "newTime": "08:00",
  "followUpRemarks": "Makluman dihantar"
}
```

When `newDate` is present the status becomes `rescheduled`.

---

## Today's Classes

Each row now also returns:

- `cancellationUuid`
- `cancellationStatus`
- `canceledBy`
- `cancellationReason`
- `cancellationNewDate`
- `cancellationNewTime`
- `isRescheduled`
- `originalDate`

A regular row shows **Dibatalkan** or **Dijadual Semula**.

A rescheduled replacement appears on its new date with **Kelas Ganti** context
and a link to the original cancellation.

Summary counts now include `canceled` and `rescheduled`.

---

## UI

- `/lessons/cancel` — create or edit a cancellation
- `/lessons/cancel?classUuid=…&date=…` — cancellation for a specific class
- `/lessons/cancel?cancellationUuid=…` — edit an existing cancellation
- `/lessons` — Cancel and View cancellation actions

The form supports:

- Canceled by
- Reason
- New date and new time
- Status
- Follow-up date and remarks

---

## Verification

Verified locally with temporary students and classes:

- Cancellation creation
- Unique class/date protection
- Today's Classes changed to Dijadual Semula
- Cancellation list and detail
- Update status and follow-up remarks
- Rescheduled replacement appears on the new date
- Original and replacement rows linked
- UI cancellation form
- UI save and edit
- Browser console: zero errors

Temporary records were removed.

Checks:

```bash
npm run typecheck
npm test
npm run build
```

All pass.

---

## Pending

- Notification to student and teacher
- Cancellation reports and repeated-cancellation counts
- Reschedule conflict checks against the new teacher/student slot
- Replacement class teacher reassignment
- Automatic credit handling (M4)

---

## Known gaps

- A cancellation cannot be created when a lesson already exists for that date.
  The operator must correct the lesson first.
- Rescheduling does not move the original weekly class schedule; it creates a
  replacement occurrence on the new date.
- New-date replacement rows do not yet validate teacher or student conflicts.
- Credit effects remain deferred to M4.
