# 28 — Today's Classes

**Status:** Implemented locally
**Last updated:** 2026-12-03
**Source:** weekly class schedules, lessons and teacher/student records

---

## Scope

M3-02 adds the daily operations view:

- Classes scheduled for today in Malaysia
- Teacher and student details
- Module and chapter
- Scored or pending status
- Grade and attendance for scored lessons
- Teacher filter and search
- Daily score progress

The score form and lesson detail screen are later M3 items.

---

## Data source

Today's classes are derived from active `class_schedules` for the current day in
`Asia/Kuala_Lumpur`.

Each row joins:

- `class_schedules`
- `classes`
- `students` and their user record
- `teachers` and their user record
- `modules`
- `lessons` for today's date

A class is **scored** when a lesson exists for the same class and today's date.
A class is **pending** when no lesson exists.

Classes with a non-active class status are excluded.

---

## API

```text
GET /api/v1/lessons/today
```

Query:

- `q` — student name, teacher name, teacher code or module
- `teacherUuid`

Response:

```json
{
  "date": "2026-12-03",
  "day": "thursday",
  "items": [],
  "summary": {
    "total": 56,
    "scored": 1,
    "pending": 55,
    "teachers": 16,
    "absent": 0
  }
}
```

Each item includes:

- Schedule UUID
- Class UUID and status
- Student UUID, name and mode
- Teacher UUID, code and name
- Start and end time
- Module and chapter
- Lesson UUID, grade, attendance and credit when scored

All routes require authentication and Operations Admin access, with Super Admin
bypass.

---

## UI

`/lessons` is now the Today's Classes view.

Page title stays **Lessons** to match the sidebar navigation.

The page contains:

- Today's date in Bahasa Melayu
- Summary cards: scheduled, scored, pending and teachers
- Score progress bar
- Search and teacher filters
- Today's class table
- Status badges for Selesai, Belum diskor and Tidak Hadir
- Link to the class profile

---

## Business rules

- Today is calculated in Malaysia time, not UTC.
- Only active schedules and active classes appear.
- A scored class shows its grade when present.
- A scored class with `attended = false` shows Tidak Hadir.
- Search and teacher filters are applied in the API.
- The view is live; there is no cache.

---

## Verification

Local result on Thursday, 3 December 2026:

```text
Scheduled today: 56
Scored: 0 initially
Pending: 56 initially
Teachers: 16
```

After creating one temporary lesson through the API:

```text
Scored: 1
Pending: 55
```

The row showed the lesson UUID, grade A, attended status and credit.

Verified:

- Today endpoint and Malaysia day calculation
- Summary counts
- Teacher filter
- Text search
- Scored and pending states
- Lesson grade display
- `/lessons` page rendering
- Page title and breadcrumb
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

- Teacher-specific view and own-class scoping
- Date navigation for other days
- Print and CSV export

---

## Known gaps

- The view is Operations Admin only. Teacher login scoping is not added yet.
- There is no action button to score a pending class until M3-03.
- The view uses the weekly schedule, so a one-off reschedule does not move a
  class between days until the reschedule flow exists.
- Credit ledger deduction is still deferred to M4.
