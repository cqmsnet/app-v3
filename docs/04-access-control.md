# 04 — Access Control

**Status:** Settled requirement, proposed implementation
**Last updated:** 2026-12-02

---

## Requirement

CQMS v3 must have:

- A **Super Admin** with full access.
- **User Access Control** so a specific user can access a specific area.
- Access that can be granted without giving the user a broad role.
- Deny-by-default behaviour.
- Full audit of access changes.

The old v2 model of a single `group_type` column is not sufficient.

---

## Model

```text
User
  +-- User Roles ----------> Role ----------> Role Permissions
  +-- Direct Permissions (grant or deny, optional scope and expiry)
```

Effective permissions are resolved as:

1. Start with no access.
2. Add permissions granted by all assigned roles.
3. Apply direct user grants.
4. Apply direct user denies, which override grants.
5. Apply Super Admin bypass, if the user is a Super Admin.

A Super Admin action is still audited.

---

## Permission codes

Use stable, dot-separated codes:

```text
area.action
area.action.scope
```

Examples:

| Code | Meaning |
|---|---|
| `students.view` | View students |
| `students.create` | Register a student |
| `students.edit` | Edit student details |
| `students.delete` | Remove or archive a student |
| `teachers.view` | View teachers |
| `teachers.manage` | Create and edit teachers |
| `classes.view` | View classes |
| `classes.manage` | Create, transfer or end classes |
| `schedules.view` | View schedules |
| `schedules.manage` | Edit schedules and slots |
| `lessons.view` | View lessons |
| `lessons.score` | Submit a lesson score |
| `lessons.correct` | Request or apply a correction |
| `lessons.correct.approve` | Approve a correction |
| `packages.view` | View packages |
| `packages.manage` | Create and edit packages |
| `credits.view` | View credit ledger |
| `credits.adjust` | Adjust credit manually |
| `invoices.view` | View invoices |
| `invoices.create` | Generate invoices |
| `invoices.edit` | Edit or void an invoice |
| `payments.view` | View payments |
| `payments.record` | Record a payment |
| `payments.reconcile` | Reconcile payments and receipts |
| `payouts.view` | View manual payouts |
| `payouts.manage` | Create and edit manual payouts |
| `payouts.approve` | Approve a manual payout |
| `whatsapp.view` | View notification logs |
| `whatsapp.send` | Send notifications or blasts |
| `reports.view` | View reports |
| `reports.finance` | View finance reports |
| `tickets.view` | View tickets |
| `tickets.manage` | Manage tickets |
| `users.view` | View users |
| `users.manage` | Create and edit users |
| `access.manage` | Assign roles and permissions |
| `settings.view` | View settings |
| `settings.manage` | Change settings |
| `archives.view` | View archive manifests (post-launch) |
| `archives.browse` | Browse archived records (post-launch) |
| `archives.restore` | Restore archived data (post-launch) |
| `audit.view` | View audit log |

The final permission catalogue will be generated in code and kept in sync with
this document.

---

## Scopes

Some permissions need a data scope:

| Scope | Meaning |
|---|---|
| `all` | All records in the permitted area |
| `assigned` | Records assigned to the user, team or branch |
| `own` | Only the user's own records |
| `none` | No access |

Example: a teacher has `lessons.score` with scope `own`. A finance user has
`invoices.view` with scope `all`.

The API must enforce the scope in the query, not only in the UI.

---

## Role templates

Roles are optional convenience bundles. They are not hard-coded branches in
application code.

| Template | Intended access |
|---|---|
| Super Admin | All permissions |
| Operations Admin | Students, teachers, classes, schedules, lessons |
| Finance | Invoices, payments, receipts, manual payouts, finance reports |
| Teacher | Own classes, own lessons, own schedule |
| Student | Own schedule, own credits, own invoices, own progress |
| Support | Tickets, notification logs, read-only operational views |
| Auditor | Read-only access to selected areas and audit log |

A user may hold more than one role. Direct grants are allowed for exceptions.

---

## Enforcement

### API

- Every protected route declares a required permission.
- Middleware checks the effective permission before the handler runs.
- Row-level queries apply the scope.
- Return `403` for authenticated but unauthorized requests.
- Never rely on a hidden button as security.

### SPA

- Hide navigation and actions the user cannot use.
- Guard routes and show a clear access-denied state.
- Treat the API response as authoritative.

### Sensitive operations

Require re-authentication or a confirmation step for:

- Changing another user's permissions
- Voiding an invoice
- Adjusting credit
- Approving a payout
- Revoking all sessions for a user
- Browsing archived financial records (post-launch)
- Restoring an archive (post-launch)
- Changing system settings

---

## Two-person control

**TBD.** For finance-sensitive actions, consider requiring two different users:

- Record verification and payout approval
- Invoice void and finance approval

This is not required for v3 launch, but the permission model must allow it.

---

## Audit

Record:

- Role created, changed or deleted
- Permission added or removed from a role
- Role assigned or removed from a user
- Direct grant or deny added or removed
- Super Admin using an override
- Super Admin browsing archived records (post-launch)
- Archive restore or export (post-launch)
- Failed access attempts on sensitive routes

Audit rows include actor, target, before, after, timestamp and request ID.

---

## UI requirements

- User list with status and roles.
- User detail with effective permissions.
- Permission matrix by area.
- Grant and revoke with reason.
- Optional expiry date.
- Search by user, role or permission.
- Clear warning when a user has broad access.
- Post-launch: read-only archive browser for Super Admin and users with
  `archives.browse`. This is not part of the launch UI.

---

## Testing

Minimum tests:

- Deny by default.
- Role grant allows access.
- Direct deny overrides role grant.
- Scope restricts rows.
- Super Admin bypass works and is audited.
- Permission change takes effect on the next request.
- Unauthorized API calls return `403`.
- UI hides actions the API would reject.

---

## Open decisions

- Whether roles are editable or fixed templates.
- Whether direct user deny is supported in the UI.
- Whether permissions can expire automatically.
- Whether branch or team scope is required.
- Whether two-person control is required for payouts.
