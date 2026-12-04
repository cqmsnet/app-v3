# 32 — Lesson History

**Status:** Implemented locally
**Last updated:** 2026-12-04
**Source:** lesson list API, lesson detail and lesson summary aggregates

---

## Scope

M3-07 adds:

- Lesson history screen
- Search and filters
- Summary totals for the filtered result
- Lesson detail screen
- Correction history on lesson detail
- Links to class and score form
- Pagination

---

## API

```text
GET /api/v1/lessons
GET /api/v1/lessons/:uuid
```

The list response now includes a `summary`:

```json
{
  "summary": {
    "total": 1,
    "attended": 1,
    "absent": 0,
    "gradeA": 0,
    "gradeB": 1,
    "gradeC": 0,
    "credit": 1,
    "creditHour": 0.5
  }
}
```

The summary applies the same filters as the list, not only the current page.

Filters:

- `q`
- `studentUuid`
- `teacherUuid`
- `classUuid`
- `month`
- `from`, `to`
- `grade`
- `attended`
- `page`, `perPage`

Lesson detail includes the lesson fields, created and corrected trace, student,
teacher, class and correction history.

---

## UI

- `/lesson-history` — lesson records, filters, summary and pagination
- `/lessons/:uuid` — lesson detail and corrections

History columns:

- Date and time
- Student
- Teacher
- Module and page
- Attendance
- Grade
- Credit

Filters:

- Search
- Month
- Teacher
- Grade
- Attendance

Summary cards:

- Lessons
- Attended
- Absent
- Credit used

Grade totals are shown in the card header.

Lesson detail shows:

- Student, teacher, date and time
- Module, chapter and page
- Attendance, grade and credit
- Remarks and absent reason
- Correction reason
- Checklist
- Created and corrected trace
- Correction history

---

## Navigation

The sidebar now includes:

- Lessons
- Lesson history
- Corrections
- Lesson score

This keeps page titles aligned with navigation labels.

---

## Verification

Verified locally with a temporary lesson:

```text
Lessons: 1
Attended: 1
Absent: 0
Credit used: 1
Grade B: 1
```

Verified:

- History summary
- Lesson row rendering
- Lesson detail
- Correction history on detail
- Edit score link
- Browser console: zero errors

Temporary records were removed. Lessons table is back to 0.

Checks:

```bash
npm run typecheck
npm test
npm run build
```

All pass.

---

## Pending

- CSV export
- Teacher and student scoped history
- Attendance and cancellation reports
- Missing score report
- Module and page progress report
- Monthly payout evidence report
- v2 lesson migration

---

## Known gaps

- The history screen is Operations Admin only.
- The summary covers all matching records, but the table is paginated.
- Lesson history is empty until lessons are migrated or submitted.
- Export requires permission and audit rules that are not built yet.
