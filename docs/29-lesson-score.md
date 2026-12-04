# 29 — Lesson Score Form

**Status:** Implemented locally
**Last updated:** 2026-12-03
**Source:** today's classes, lesson prefill, lesson create/correction API

---

## Scope

M3-03 adds the score form:

- Class and date selection when opened directly
- Prefill from the class, weekly schedule and previous lesson
- Existing lesson detection for corrections
- Attendance (present or absent)
- Time, credit, module, chapter and page range
- Grade selection
- Checklist rendering when module checklist data exists
- Teacher remarks
- Correction reason when editing an existing score
- Create and correction submission
- Link from Today's Classes

Cancellation and reschedule remain M3-04 and M3-05.

---

## Prefill API

```text
GET /api/v1/lessons/prefill?classUuid=…&date=YYYY-MM-DD
GET /api/v1/lessons/class-options
```

`date` defaults to today in Malaysia.

Prefill response includes:

- Class, student, teacher and module details
- Matching weekly schedule for the date
- Existing lesson for the date
- Previous lesson for the class
- Checklist field names from `chapter_checklists` or `modules.checklist`
- Suggested time, module, chapter, page range, credit and credit hour

Class options return all active classes with student, teacher and module labels.

---

## UI

`/lesson-score` is now the score form.

Without a class:

- Class selector
- Date selector
- Open form action

With a class and date:

- Student and teacher summary
- Attendance selector
- Lesson time and credit
- Module, chapter and page range
- Checklist
- Grade cards A, B and C
- Remarks
- Correction reason for existing lessons

Today's Classes links directly to the form with the class UUID and date.

Existing lessons show **Scored** and submit as a correction.

---

## Prefill rules

- A class/date pair with an existing lesson loads that lesson.
- Otherwise the suggested values come from:
  - weekly class schedule for the date
  - class module
  - previous lesson page range
  - student current page
  - module chapter start
- Suggested credit is the schedule duration divided by 30 minutes, with a
  minimum of 1.
- Suggested credit hour is `credit / 2`.
- Suggested page start is previous `pageTo + 1`, then student current page,
  then module chapter start.
- Checklist values are restored from the existing lesson when present.

---

## Business rules

- The form can create a lesson only for an active class.
- Changing the date reloads prefill for that date.
- Existing lessons require a correction reason.
- Grade defaults to A for a new lesson.
- Credit hour follows the credit value.
- Attendance is Present or Absent in this phase.
- Cancellations and reschedules are not created from this form yet.

---

## Verification

Verified locally with a class scheduled on Thursday, 3 December 2026:

```text
Student: Kanita binti Bahadun
Teacher: Intan
Module: Celik Huruf
Chapter: Huruf Tunggal
Schedule: 07:30–08:00
Suggested page: 5–5
Suggested credit: 1
```

Verified:

- Class options endpoint
- Prefill endpoint
- Schedule time prefill
- Module and chapter prefill
- Page range prefill
- Credit and credit-hour prefill
- Form submission from the UI
- Today's Classes changed to Scored after submission
- Existing lesson prefill
- Correction reason field
- Correction submission
- Correction trace saved
- Search and links on Today's Classes
- Browser console: zero errors

Temporary lesson and test admin were removed. Lessons table is back to 0.

Checks:

```bash
npm run typecheck
npm test
npm run build
```

All pass.

---

## Pending

- Credit-ledger deduction (M4)
- Teacher self-service access and own-class scoping
- Checklist data population for modules and chapters
- Draft save

---

## Known gaps

- Absence currently creates a lesson with `attended = false`; the cancellation
  model is M3-04.
- Checklist fields are empty until checklist data is populated.
- The form is Operations Admin only.
- Credit is stored on the lesson but not deducted from the ledger until M4.
- The 24-hour teacher edit window is not enforced yet.
