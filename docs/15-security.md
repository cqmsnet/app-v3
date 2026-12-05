# 15 — Security

**Status:** Settled requirements, proposed controls
**Last updated:** 2026-12-02

---

## Security goals

- Only authorized users can access an area.
- Users can only see the rows allowed by their scope.
- When archiving is delivered, archived data is read-only and restricted to authorized users.
- Money and credit mutations are traceable and idempotent.
- Secrets are never exposed to the client or committed to source.
- Files are private and access-controlled.
- Public endpoints cannot trigger privileged jobs.
- Security events are logged and reviewable.

---

## Threat model

Primary risks:

| Risk | Example |
|---|---|
| Broken access control | Any logged-in user reaches admin routes |
| IDOR | Changing a UUID or ID to read another student |
| Credential attack | Credential stuffing, OTP brute force |
| Webhook spoofing | Forged Billplz callback |
| Malicious upload | Executable file disguised as an image |
| Secret leakage | API key committed to source |
| Injection | Unsafe SQL or query construction |
| XSS | Unsafe rendering of user content |
| CSRF | State-changing request from another site |
| Abuse | Public cron or queue trigger |
| Data loss | Archive deleted before verification (post-launch) |
| Archive tampering | Writing to archived data or restoring without approval (post-launch) |

---

## Authentication

See [`05-authentication.md`](./05-authentication.md).

Dual-mode:

- Web: HttpOnly, Secure, SameSite=Lax session cookie.
- iOS: opaque bearer access token plus refresh token, stored in Keychain.
- Both resolve to the same `auth_sessions` record and permission model.
- CSRF protection on cookie-authenticated mutations only.
- Refresh-token rotation and reuse detection.

Minimum controls:

- Strong password policy.
- PBKDF2-HMAC-SHA-256, 100,000 iterations, 16-byte salt, 32-byte key.
  Cloudflare Workers Web Crypto rejects iteration counts above 100,000.
- Rate limiting.
- Session/token rotation.
- Server-side revocation and device listing.
- Store only hashes of session and refresh tokens.
- No MFA at launch; design for future MFA on privileged users.

---

## Authorization

See [`04-access-control.md`](./04-access-control.md).

Minimum controls:

- Deny by default.
- Permission check on every protected route.
- Row-level scope in queries.
- No authorization logic only in the SPA.
- Sensitive actions require a reason and audit.

---

## Input and output

- Validate all input at the API boundary.
- Use parameterised queries. Never concatenate SQL.
- Escape output in the SPA.
- Avoid rendering raw HTML from user input.
- Enforce maximum lengths and file sizes.
- Reject unknown fields on sensitive payloads.

---

## CSRF and CORS

- CSRF protection for cookie-authenticated mutations.
- CORS closed by default.
- Explicit allow-list for preview deployments.
- Webhooks use provider signatures, not cookies.
- Same-site cookies where possible.

---

## Secrets

- Store secrets in Cloudflare secrets.
- Never commit secrets to the repository.
- Separate secrets per environment.
- Rotate provider keys on a schedule.
- Do not log secrets or full request bodies containing credentials.
- Remove any legacy Billplz key that may still be in use.

---

## Webhooks

For Billplz and messaging providers:

- Verify the signature.
- Check the event ID and idempotency.
- Check amount and reference against the database.
- Reject unknown or stale events.
- Log the event without exposing secrets.
- Return a fast acknowledgement and process asynchronously where appropriate.

---

## File uploads

See [`12-files-and-r2.md`](./12-files-and-r2.md).

Minimum controls:

- Allow-list of types.
- Magic-byte validation.
- Size limits.
- Private buckets.
- Signed URLs.
- Access check before signing.
- Checksum and audit.

---

## Cron and queues

- Cron and Queue handlers have no public HTTP route.
- Cron requests are authenticated by Cloudflare, not by a URL secret.
- Jobs are idempotent.
- Failures alert and do not silently delete data.
- Archive deletion requires a verified manifest.

---

## Archive — post-launch

- Archive browse routes are read-only.
- Require `archives.browse`.
- Audit archive reads and exports.
- Restore requires `archives.restore` and approval.

## `cqms.net`

`cqms.net` access is outside this project's scope. The owner manages it
manually. v3 must not depend on a writable connection to it.

Remove or rotate v2 credentials that are no longer needed.

---

## Data protection

- Collect only necessary personal data.
- Restrict exports to authorized users.
- Redact sensitive data in logs.
- Do not copy production data into development without anonymisation.
- Define retention for logs and files.
- Encrypt data in transit and at rest through Cloudflare.

---

## Audit

Record at minimum:

- Login and logout
- Failed login
- Permission changes
- Money and credit mutations
- Invoice void
- Payout approval
- Archive created, restored or deleted (post-launch)
- Settings changes
- Sensitive file access

Audit rows include actor, target, before, after, timestamp and request ID.

---

## Monitoring and alerts

- Elevated 5xx rate
- Failed login spikes
- Failed webhook verification
- Queue backlog
- Cron failure
- Archive failure (post-launch)
- Unusual export volume
- Permission changes outside normal hours

---

## Open decisions

- Future MFA method and enforcement date.
- Password hashing algorithm.
- Log retention.
- Virus scanning provider.
- Error tracking provider.
- Incident response owner.
- Whether to use Cloudflare Access for internal staff.
- Data anonymisation rules for non-production environments.
- Whether archive browsing requires a separate confirmation step (post-launch).
- How to verify that `cqms.net` has been locked down externally.
