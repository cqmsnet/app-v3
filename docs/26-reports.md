# 26 — People and Class Reports

**Status:** Implemented locally
**Last updated:** 2026-12-03
**Source:** v3 students, teachers, classes and class schedules

---

## Scope

M2-06 covers the operational report for people and classes:

- Live dashboard summary
- Student status distribution
- Active student mode distribution
- Class status distribution
- Teacher status distribution
- Active classes by module
- Teacher workload
- Active classes without a weekly schedule
- Data-health checks

Finance, lesson, attendance and credit reports belong to later phases.

---

## Dashboard

The dashboard now reads live operational counts instead of placeholder values:

- Active students
- Active teachers
- Active classes
- Booked weekly slots

It also shows data-health warnings and the Worker API status.

The page title and breadcrumb follow the active navigation item.

---

## Reports page

`/reports` shows:

- Summary cards
- Distribution bars
- Data-health checks
- Teacher workload table
- Active classes without schedule
- Active classes by module
- Teacher search
- Print action
- Manual refresh

The report states when it was generated.

---

## API

```text
GET /api/v1/reports/people-classes
```

Requires authentication and Operations Admin access, with Super Admin bypass.

Response sections:

| Section | Content |
|---|---|
| `summary` | Active students, teachers, classes and scheduled slots |
| `studentsByStatus` | Student counts by status |
| `studentsByMode` | Active student counts by KBO, KBI, KBB |
| `teachersByStatus` | Teacher counts by status |
| `teachersByType` | Active teacher counts by Guru and Penyelia |
| `classesByStatus` | Class counts by status |
| `classesByModule` | Active class counts by module |
| `teacherWorkload` | Active students, active classes and booked slots per teacher |
| `unscheduledClasses` | Active classes with no active weekly slot |
| `dataHealth` | Integrity counts |
| `generatedAt` | Report timestamp |

---

## Metric definitions

| Metric | Definition |
|---|---|
| Active students | `students.status = 'active'` |
| Active teachers | `teachers.status = 'active'` |
| Active classes | `classes.status = 'active'` |
| Booked slots | `class_schedules.status = 'active'` |
| Teacher active students | Active students whose `current_teacher_id` is the teacher |
| Teacher active classes | Active classes whose `teacher_id` is the teacher |
| Teacher booked slots | Active weekly slots for the teacher |
| Unscheduled class | Active class with no active `class_schedules` row |
| Students with multiple active classes | Active students with more than one active class |

---

## Data health checks

- Active students without a current teacher
- Active students without an active class
- Students with multiple active classes
- Active classes without a weekly schedule

The first three should normally be zero. Unscheduled classes are expected for
some migrated students and are actionable from the report.

---

## Verification

Local report result:

```text
Active students: 201
Active teachers: 32
Active classes: 203
Booked slots: 398
Unscheduled active classes: 14
Teacher workload rows: 85
Module rows: 17
```

Data health:

```text
Active students without teacher: 0
Active students without class: 0
Students with multiple active classes: 0
Active classes without schedule: 14
```

UI smoke test:

- Opened `/reports`
- Confirmed summary cards and all four distributions
- Confirmed 85 teacher workload rows
- Confirmed 14 unscheduled classes
- Searched for one teacher and confirmed the table filtered to one row
- Confirmed zero browser console errors
- Checked the live dashboard counts
- Checked topbar title and breadcrumb on `/reports`

Checks:

```bash
npm run typecheck
npm test
npm run build
```

All pass.

---

## Pending

- CSV export with permission and audit
- Date-range and month filters
- Teacher-scoped reports
- Lesson, attendance and cancellation reports (M3)
- Credit reports (M4)
- Finance reports (M5)
- Saved report views
- Scheduled report delivery
- Archive-aware reporting (post-launch)
- Full permission matrix enforcement (M1-02)

---

## Known gaps

- Reports are live queries, not cached snapshots.
- CSV export is not implemented yet because export permission and audit rules are
  not built.
- The report currently loads all 85 teacher rows in one response. Pagination
  can be added if the teacher count grows.
- Finance figures are deliberately absent until the finance module exists.
