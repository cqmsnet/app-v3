# 42 — Teacher Access

**Status:** Implemented locally
**Last updated:** 2026-12-18

---

## Overview

Teacher accounts now have a dedicated, own-data-scoped workspace in CQMS v3.

Teachers inherit the existing `teacher` role assigned to migrated teacher users
and are linked to a `teachers` record (`teacherUuid` in the session). No database
migration is required.

## Access model

### View mode / scoping

- A teacher-only account (`teacher` role, not admin or supervisor) always resolves
  to teacher scope on the API.
- A dual-role account (supervisor + teacher, e.g. Mazirah) uses the existing
  Guru/Penyelia toggle; teacher mode scopes to own teacher data.
- Admin and supervisor-only accounts are unchanged.

### Teacher-facing modules

| Module | Access |
|---|---|
| Dashboard | Teacher dashboard shortcuts |
| Students | Own students only, read-only; profile tabs Overview, Classes, Lessons, Credits |
| Classes | Own classes only, read-only; class details and weekly schedule |
| Lessons | Today's classes for own teacher; Score / View class |
| Lesson score | Own classes; create lesson score or correct own lesson with reason |
| Lesson history | Own lessons only; filters and lesson detail |
| My payouts | Own payout records only |
| Lesson detail | Own lessons, including Remarks and Checklist |

### Restricted modules

Teachers receive `403` from the API and do not see navigation for:

- Teachers administration, student create/edit/status
- Class create/transfer/end, schedules and cancellations
- Corrections approval, credits ledger, packages
- Invoices, payments, receipts, payouts administration, finance reports
- Reports, notifications, tickets and system administration

### Lesson write scoping

- `POST /api/v1/lessons` — allowed for teacher role; class must belong to the
  logged-in teacher.
- `PATCH /api/v1/lessons/:uuid` — allowed for teacher role; lesson must belong
  to the logged-in teacher and requires `correctionReason`.
- `GET /api/v1/lessons/prefill` — teacher mode checks class ownership before
  returning data.
- Corrections approval/rejection remains admin/supervisor only. In Guru mode
  the lesson score form hides the approval-request action and uses direct
  correction with a mandatory reason.

### UI behaviour

- Pure teacher accounts see only teacher menu items and are labelled `Guru`.
- Teacher mode hides Add/Edit/Status/Transfer/End/Cancel controls and finance
  tabs.
- Combined view/sidebar mode switch remains available only to dual-role
  supervisor + teacher accounts.

### Route guard scoping fix

Previously each API route module registered middleware with `.use('*')` while
mounted at `/api/v1/`, which leaked early route guards onto later route modules.
Route guards are now scoped to their own path prefixes (for example
`/students/*`, `/teachers/*`, `/lessons/*`, `/reports/*`) so a pure teacher
request reaches the correct module and still receives 403 on restricted paths.

## Teacher onboarding

1. Admin opens the teacher record on `/teachers`.
2. Ensure the teacher has an email and is active.
3. Press **Invite** and copy the generated `/accept-invite?token=...` link
   (valid 7 days, single use).
4. Teacher opens the link, sets a password of at least 12 characters, then logs
   in at `/login` with email and password.
5. The teacher lands on the Guru dashboard.

## Training materials

Public tutorial page: `/tutorials/guru` (accessible without login, linked from
the login page, invite page and teacher dashboard).

- `apps/web/public/tutorials/guru/Panduan-Guru-CQMS.pdf` — 14-page illustrated guide.
- `apps/web/public/tutorials/guru/Video-Panduan-Guru-CQMS.mp4` — narrated
  Bahasa Melayu video (GPT Luna v2, 5m58s).
- `apps/web/public/tutorials/guru/poster.jpg` — video poster.
- `docs/tutorials/guru/video-script-gpt-luna.md` — v2 narration script.

## Verification

- Teacher session (Intan, `teacher` role): students 94 (own only) vs admin 1,454;
  classes 104; lessons 8,306; class options 36; today 7; payouts 39.
- Restricted endpoints return 403: teachers, invoices, payments, receipts,
  payouts, packages, credits, reports/dashboard, corrections, options, schedules.
- Cross-teacher student detail, lesson prefill, lesson create and lesson update
  return 403.
- Invite → accept password → login flow verified for a teacher account.
- Admin and supervisor access verified unchanged.
- Mobile 390×844 audit: no horizontal overflow on teacher pages.
- `npm run typecheck` and web build pass.
