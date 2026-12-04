# 06 — People, Classes and Schedule

**Status:** Proposed domain rules
**Last updated:** 2026-12-02

---

## Students

### Lifecycle

```text
waiting -> active -> inactive -> active
                  -> removed
```

Proposed statuses:

| Status | Meaning |
|---|---|
| `waiting` | Registered but not yet placed in a class |
| `active` | Currently receiving lessons |
| `inactive` | Temporarily stopped; may return |
| `removed` | Permanently left |

### Core fields

- User identity
- Student code and UUID
- Status
- Mode: `kbo`, `kbi`, `kbb`
- Intake month
- Current teacher
- Current package
- Current module and page
- Guardian or contact details
- Notes and tags

### Rules

- A student must have a user identity.
- A student can have one current teacher, with history preserved.
- A student can change packages; history must remain.
- Removing a student does not delete lessons, invoices or payments.
- Inactive students stop receiving new monthly credit and invoices.

---

## Teachers

### Lifecycle

```text
probation -> active -> inactive -> active
                    -> terminated
```

`inactive` is retained from v2. Teacher code is immutable for normal admins and
editable by Super Admin only. Payout status is displayed as **Penyelia** in the
UI while the code and database use `supervisor`.

### Core fields

- User identity
- Teacher code and UUID
- Type: teacher or supervisor
- Status
- Joined date and left date
- Employment terms, effective-dated for records
- Availability slots

### Rules

- A teacher must have a user identity.
- A teacher can teach many students.
- A teacher can be transferred or reassigned.
- Historical lessons remain linked to the teacher who taught them.
- Manual payout records remain after termination.

---

## Classes

A class is the ongoing relationship between a student, a teacher and a module.

### Statuses

| Status | Meaning |
|---|---|
| `active` | Ongoing |
| `rescheduled` | Temporarily paused or moved |
| `inactive` | Not currently running |
| `removed` | Ended |

### Rules

- A student should normally have one active class at a time.
- A class belongs to exactly one student and one teacher.
- Transferring a student creates history; do not overwrite the old class.
- Removing a class does not delete lessons.
- A class may have a module assigned.
- The module and page position drive the lesson score form.

---

## Schedule

### Slots

- Slot length: 30 minutes.
- Operating window: **07:00 to 23:00** Malaysia time, matching v2.
- Days: Monday to Sunday.
- A teacher has weekly availability.
- A teacher may edit their own schedule.
- A student has scheduled class times.
- A slot can be available, blocked or booked.

### Rules

- No double-booking of the same teacher at the same time.
- No double-booking of the same student at the same time.
- Rescheduling preserves the original schedule history.
- Schedule changes must be auditable.
- Time is stored in UTC and displayed in `Asia/Kuala_Lumpur`.

Implemented in [`25-schedules.md`](./25-schedules.md).

---

## Student 360 view

A single view should show:

- Profile and contact details
- Status and teacher
- Package and credit balance
- Current module and page
- Upcoming schedule
- Recent lessons
- Invoices and receipts
- Payment status
- Notes and tickets

Access is controlled by permission and scope.

---

## Migration from v2

Legacy tables:

- `student`
- `student_info`
- `teacher`
- `teacher_info`
- `class`
- `teacher_schedule`
- `inactive_student`
- `removed_student`

Preserve:

- Original IDs as `legacy_id`
- Intake dates
- Status history
- Teacher and class history
- Notes

Resolve before import:

- Orphan students without users
- Duplicate teacher codes
- Conflicting class statuses
- Invalid dates and mixed character sets

---

## Open decisions

- Whether `waiting` is a student status or a separate intake queue.
- Whether a student can have multiple active classes.
- Whether KBB classes have multiple students in one class record.
- Exact operating hours.
- Whether branch or centre is required.
- How guardians and family accounts are modelled.
