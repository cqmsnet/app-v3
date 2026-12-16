# 23 — Students

**Status:** Implemented locally
**Last updated:** 2026-12-03
**Source:** v2 student registration, student profile, class and credit tables

---

## v2 findings

| Item | v2 reality |
|---|---:|
| Students | 1,454 |
| Active | 201 |
| Inactive | 238 |
| Removed | 1,015 |
| Classes | 2,007 |
| `student_info` rows | 361 |
| Inactive status rows | 581 |
| Removed status rows | 568 |
| Packages | 81 |
| Modules | 21 |
| Student users with no password | 1,453 |
| Student users with bcrypt password | 1 |
| Student users with no email | 1,172 |
| Student credit rows | 938 |
| Booked teacher schedule rows | 398 |

Most v2 students cannot log in to v3 yet because they have no password and often
no email. Student management and the Student 360 view are admin-side features
first.

---

## Implemented scope

- Student directory
- Search and filters
- Create student
- Edit student
- Student 360 view
- Status changes with history
- Teacher and package assignment
- Initial credit ledger entry on registration
- Automatic active class creation when a teacher is selected
- Student role assignment
- Student migration from v2
- Package, module and class migration from v2

---

## Schema additions

| Table / field | Purpose |
|---|---|
| `student_profiles` | v2 `student_info` |
| `student_status_events` | Inactive, removed and active history |
| `students.current_package_id` | Current package reference |
| `students.default_package_id` | Default billing package |
| `students.legacy_id` | v2 student ID |
| `classes.legacy_id` | v2 class ID |
| `modules.legacy_id` | v2 module ID |
| `packages.legacy_id` | v2 package ID |

---

## API

```text
GET    /api/v1/students
GET    /api/v1/students/options
POST   /api/v1/students
GET    /api/v1/students/:uuid
PATCH  /api/v1/students/:uuid
PATCH  /api/v1/students/:uuid/status
```

All routes require authentication and Operations Admin access, with Super Admin
bypass.

---

## UI

- `/students` — directory, search, status and mode filters
- `/students/new` — create student
- `/students/:uuid` — Student 360
- `/students/:uuid/edit` — edit student

Student 360 tabs:

- Overview
- Classes
- Lessons
- Credits
- Invoices
- Status

The status tab records a reason and writes a status history row.

---

## Business rules

- Student statuses: `active`, `inactive`, `removed`, `waiting`.
- Modes: `kbo`, `kbi`, `kbb`.
- Email is optional, but must be unique when present.
- Phone is not unique because families often share numbers.
- A student can be created without a teacher or package.
- Creating a student with a package generates the current-month invoice
  automatically; editing package fields does the same when no current-month
  invoice exists.
- `/student/new` teacher options are sorted A–Z by teacher name and show
  `name · code`.
- Selecting a teacher during registration creates an active class.
- Selecting a current package creates a student package record.
- Selecting a package creates an opening `monthly_grant` credit entry.
- Status changes never delete the student; they append status history.
- Student records are kept when a student leaves.

---

## Migration

Command:

```bash
npm run migrate:v2-students
npm run migrate:v2-students -- --remote
```

Migrates:

- 81 packages
- 21 modules
- 1,454 students
- 1,454 student profiles
- 2,006 classes (1 orphan class skipped)
- 1,107 status events
- 938 opening credit balances
- 398 booked teacher schedule slots
- Student role assignments

Local result:

```text
Students: 1,454
Classes: 2,006
Student profiles: 1,454
Status events: 1,107
Credit ledger entries: 938
Booked class schedules: 398
Users: 1,540
```

Emails:

- Placeholder emails (`-`, `--`) become `NULL`.
- Duplicate emails become `NULL` to preserve the unique login email constraint.
- 1,172 students still have no email.

Phones:

- Empty student phones are replaced with a migration-safe placeholder.

---

## Verification

Verified:

- Student list and filters
- Student detail
- Student options
- Create student
- Update student
- Status change
- Initial credit balance
- Class creation
- Teacher student counts now populate
- Student migration counts

Temporary test records were removed after verification.

---

## Pending

- Student login/invite flow for the 1,453 students without passwords
- Email/phone collection for students without email
- Invoice and payment migration
- Lesson migration
- Student portal
- Student documents and profile image migration to R2
- Full permission matrix enforcement

---

## Known gaps

- Most students cannot log in until email and password are set.
- Invoices and payments are not migrated yet.
- Lessons are not migrated yet.
- The Student 360 invoices tab will remain empty until finance migration.
- Two migrated students have more than one active class and need manual review.
