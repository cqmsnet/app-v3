# 07 — Lessons

**Status:** M3 complete locally — lessons, scoring, cancellations, corrections and history
**Last updated:** 2026-12-04

Implemented API scope: [`27-lessons.md`](./27-lessons.md).
Today's classes: [`28-today-classes.md`](./28-today-classes.md).
Score form: [`29-lesson-score.md`](./29-lesson-score.md).
Cancellations and reschedules: [`30-cancellations-and-reschedules.md`](./30-cancellations-and-reschedules.md).
Corrections: [`31-corrections.md`](./31-corrections.md).
Lesson history: [`32-lesson-history.md`](./32-lesson-history.md).

---

## Lesson purpose

A lesson is the record of a delivered class. It is the source of truth for:

- Attendance
- Teaching progress
- Module and page advancement
- Credit consumption
- Teacher activity
- Manual payout review
- Parent and student notifications

---

## Lesson fields

| Field | Notes |
|---|---|
| `class_id` | The class that produced the lesson |
| `teacher_id` | Teacher who delivered it |
| `student_id` | Student who attended |
| `date` | `YYYY-MM-DD`, Malaysia date |
| `time_start`, `time_end` | UTC storage, Malaysia display |
| `attended` | Present, absent, cancelled or rescheduled |
| `credit` | Credit consumed |
| `credit_hour` | Time value, 0.5 for a 30-minute lesson in v2 |
| `module` | Module and chapter |
| `page_from`, `page_to` | Progress |
| `checklist` | Structured checklist result |
| `grade` | A, B or C |
| `remarks` | Teacher notes |
| `created_by`, `created_at` | Audit |
| `corrected_by`, `corrected_at`, `correction_reason` | Correction trace |

---

## Attendance outcomes

| Outcome | Credit effect | Notes |
|---|---|---|
| Present | Deduct credit | Normal lesson |
| Absent | Policy TBD | May deduct, may not; requires reason |
| Cancelled by student | Policy TBD | Follow-up required |
| Cancelled by teacher | No deduction | Reschedule |
| Rescheduled | No deduction until delivered | Link to original |

The exact credit effect for absence and cancellation must be confirmed against
business policy. Do not assume v2 behaviour is correct.

---

## Score submission flow

1. Teacher opens today's classes.
2. Selects a student or class.
3. Form is pre-filled with module, current page and checklist.
4. Teacher records attendance, page range, checklist and grade.
5. Teacher submits.
6. API validates, writes the lesson, deducts credit atomically, and audits.
7. Notification is queued if enabled.

Target: a teacher can submit a score in under 60 seconds.

---

## Validation

- One lesson per class per date, unless the class genuinely meets twice.
- Lesson date must not be in the future beyond an allowed window.
- Page range must be valid for the module.
- Credit must match the package and lesson length.
- Teacher must be assigned to the class.
- Student must be active for the lesson date.
- Duplicate submissions must be blocked by idempotency.

---

## Edit and correction window

Proposed:

- Teacher may edit their own lesson within 24 hours.
- After 24 hours, the teacher submits a correction request.
- An authorized user approves or rejects the request.
- Direct correction by an authorized user is allowed with a mandatory reason.
- Every correction is audited.

This mirrors v2's `lesson_update_request` but makes the rules explicit.

---

## Cancellation and reschedule

Separate from the lesson record:

- Original date and time
- Cancelled by: student, teacher, centre
- Reason
- New date and time, if rescheduled
- Follow-up status and remarks
- Who handled it

Rules:

- Cancellation must not silently delete a lesson.
- Reschedule creates a clear link between the original and replacement.
- Repeated cancellations should be reportable.

---

## Credit integration

- Credit deduction happens in the same atomic operation as lesson creation.
- A failed credit deduction must roll back the lesson, or leave an explicit
  exception record.
- Reversing a lesson creates a compensating ledger entry, not a deleted row.
- The ledger entry references the lesson.

See [`08-packages-and-credits.md`](./08-packages-and-credits.md).

---

## Manual payout impact

Lessons are the evidence for manual payouts.

v3 does not calculate teacher pay. It provides:

- Monthly lesson totals per teacher
- Credit and credit-hour totals
- Student and mode breakdown
- Cancellation and absence counts

Finance uses these reports to prepare the manual payout.

See [`10-payouts-manual.md`](./10-payouts-manual.md).

---

## Notifications

Possible events:

- Lesson score submitted
- Lesson cancelled
- Lesson rescheduled
- Missing score reminder

Notifications are queued and retried. See
[`11-whatsapp-notifications.md`](./11-whatsapp-notifications.md).

---

## Open decisions

- Credit effect of absence and cancellation.
- Edit window length.
- Whether teachers can backdate lessons.
- Whether one class can have multiple lessons per day.
- Whether checklist results are required or optional.
- Whether grade is required.
- Whether lesson notes are visible to students.
