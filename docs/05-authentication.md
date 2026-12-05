# 05 — Authentication

**Status:** Settled dual-mode authentication
**Last updated:** 2026-12-02

---

## Settled decisions

| Decision | Value |
|---|---|
| Login method | Email + password |
| Password hashing | PBKDF2-HMAC-SHA-256, 100,000 iterations, 16-byte salt, 32-byte key |
| Legacy v2 hashes | Verify bcrypt once on login, then rehash with PBKDF2 |
| Web authentication | HttpOnly session cookie |
| Web session lifetime | 12h idle / 7d absolute |
| Admin and finance session | 30m idle / 8h absolute |
| iOS authentication | Opaque bearer access token + refresh token |
| Access token lifetime | 15 minutes |
| Refresh token lifetime | 30 days, rotated; 90-day absolute limit |
| iOS auth protocol | First-party token endpoint now; OAuth 2.1 + PKCE later if needed |
| API | One API, two authentication adapters |
| Token format | Opaque tokens, not JWT, for launch |
| Session source of truth | D1 `auth_sessions`; optional KV cache |
| MFA | Not required for launch |
| CSRF | Required for cookie-authenticated mutations |
| Public domain | `app.celikquran.com` |

Both web and iOS resolve to the same internal user, permissions and audit trail.

---

## Why dual-mode

- The web SPA is same-origin with the API, so an HttpOnly cookie is the safest
  and simplest browser mechanism.
- A native iOS app does not have `document.cookie`; the equivalent protection
  is the iOS Keychain.
- Forcing cookies onto iOS is awkward.
- Forcing bearer tokens into web `localStorage` is unsafe.
- Dual-mode gives each client the correct mechanism without splitting the API.

---

## Architecture

```text
Web SPA
  -> POST /api/v1/auth/login
  -> Set-Cookie: cqms_session=<opaque>; HttpOnly; Secure; SameSite=Lax
  -> Browser sends cookie automatically
  -> Worker resolves session from D1 / KV cache

iOS app
  -> POST /api/v1/auth/token
  -> access_token (short-lived) + refresh_token (long-lived)
  -> Store both in Keychain
  -> Send Authorization: Bearer <access_token>
  -> Refresh when access token expires

Both
  -> same auth adapter
  -> same user, permissions and scope
  -> same business endpoints
```

---

## Auth adapters

The API has one middleware with two adapters.

### Cookie adapter

1. Read `cqms_session` from the `Cookie` header.
2. Hash the token and look up `auth_sessions`.
3. Reject if missing, expired or revoked.
4. For mutations, verify the CSRF token and Origin.
5. Attach the principal to the request.

### Bearer adapter

1. Read `Authorization: Bearer <token>`.
2. Hash the token and look up `auth_sessions`.
3. Reject if missing, expired or revoked.
4. Attach the principal to the request.
5. No CSRF check is needed because the browser does not attach the header
   automatically.

If both are present, prefer the bearer token and log the anomaly.

---

## Web session

Cookie:

```http
Set-Cookie: cqms_session=<random>; HttpOnly; Secure; SameSite=Lax; Path=/
```

Requirements:

- Random opaque session token, at least 256 bits.
- Store only a SHA-256 hash in `auth_sessions`.
- `HttpOnly`, `Secure`, `SameSite=Lax`.
- Rotate the session ID after login and privilege change.
- Logout revokes the session and clears the cookie.
- Password change revokes all sessions.
- User deactivation revokes all sessions.
- Admin can revoke a user's sessions.
- Default: 12-hour idle timeout, 7-day absolute lifetime.
- Super Admin and finance: 30-minute idle timeout, 8-hour absolute lifetime.
- Sensitive actions require re-authentication even within an active session.

CSRF:

- Required for cookie-authenticated `POST`, `PATCH`, `PUT` and `DELETE`.
- Use a synchroniser token or double-submit token.
- Verify `Origin` or `Referer` as a second check.
- Return `403` on failure.
- Do not apply CSRF checks to bearer-authenticated requests.

---

## iOS tokens

Use opaque tokens for launch.

- Access token: 15 minutes.
- Refresh token: 30 days, rotated on every use.
- Refresh absolute limit: 90 days.
- Store only hashes in `auth_sessions`.
- Store tokens in the iOS Keychain, never `UserDefaults`.
- Rotate the refresh token on every use.
- Detect refresh-token reuse and revoke the session.
- Support per-device revocation.
- Show a session/device list in the app and web account settings.
- Revoke all sessions on password change or account compromise.

Do not use a stateless JWT for launch. Permissions and account status must take
effect immediately.

The first iOS release uses the first-party token endpoint. OAuth 2.1 + PKCE is
the planned upgrade path if third-party clients or SSO become necessary.

---

## Auth session record

`auth_sessions` stores both web and native sessions.

| Field | Purpose |
|---|---|
| `id` | Internal ID |
| `user_id` | Owner |
| `client_type` | `web`, `ios`, `android`, `api` |
| `session_token_hash` | Hashed web session or access token |
| `refresh_token_hash` | Hashed refresh token, native only |
| `access_expires_at` | Access expiry |
| `refresh_expires_at` | Refresh expiry, native only |
| `last_seen_at` | Last activity |
| `device_label` | Human-friendly device name |
| `user_agent` | Client metadata |
| `ip_address` | Last known IP |
| `revoked_at` | Revocation timestamp |
| `revoke_reason` | Reason |
| `created_at` | Creation time |

---

## API endpoints

```text
POST   /api/v1/auth/login       Web: set HttpOnly cookie, return CSRF token
POST   /api/v1/auth/token       iOS: return access + refresh tokens
POST   /api/v1/auth/refresh     iOS: rotate refresh token
POST   /api/v1/auth/logout      Revoke current session
GET    /api/v1/session          Current user, permissions and CSRF token
GET    /api/v1/sessions         List active sessions/devices
DELETE /api/v1/sessions/:id     Revoke a session/device
```

`/auth/login` and `/auth/token` are separate on purpose. Do not let the client
choose an insecure mode.

---

## Passwords

Passwords are **hashed**, not encrypted. Encryption is reversible; password
storage must be one-way.

- Minimum length: 12 characters.
- Allow long passphrases.
- Check against a breached-password list where feasible.
- Never store or log plaintext passwords.
- Never use MD5, SHA-1 or unsalted hashes.

### PBKDF2 parameters

PBKDF2-HMAC-SHA-256 via the native Web Crypto API:

| Parameter | Value |
|---|---|
| Algorithm | PBKDF2-HMAC-SHA-256 |
| Iterations | 100,000 |
| Salt | 16 random bytes per password |
| Derived key | 32 bytes |
| Encoding | `pbkdf2-sha256$100000$<salt>$<hash>` |
| Comparison | Constant-time |

Store the algorithm, iteration count and salt with the hash so parameters can be
upgraded later.

PBKDF2 is natively supported on Workers, has no WASM bundle, and is approved for
password storage when configured with strong parameters and rate limiting.

Argon2id remains the stronger memory-hard option, but it requires a
Workers-compatible WASM build and careful CPU/memory benchmarking. It is not
selected for launch.

### Legacy v2 hashes

v2 uses bcrypt. v3 uses PBKDF2.

Settled migration path:

1. On login, if the stored hash is legacy bcrypt, verify it once.
2. If verification succeeds, immediately rehash the password with PBKDF2.
3. Store the new hash and mark the credential migrated.
4. If verification fails, reject the login normally.

A temporary bcrypt verifier is required for migrated accounts only. It must not
remain the primary algorithm.

For accounts that cannot be migrated, the fallback is a forced password reset.

---

## MFA

Not required for launch. Design for future TOTP or passkey support for Super
Admin and finance users.

---

## Password reset

- Verified email address.
- Single-use, expiring reset token.
- Token stored as a hash.
- Reset revokes all sessions.
- Admin-assisted reset for locked-out users.
- All actions audited.

---

## Rate limiting and lockout

- Login attempts limited per account, IP and device.
- Token refresh limited per session.
- Progressive delay after repeated failures.
- Temporary lockout.
- Alert on repeated failures for privileged accounts.
- Do not reveal whether an email exists.

---

## Audit events

- Login succeeded / failed
- Web session created / revoked
- Native token issued / refreshed / revoked
- Refresh-token reuse detected
- Password changed / reset
- Session list viewed
- Device revoked
- Account locked / unlocked

---

## Implementation status

**Web login implemented — 2026-12-02**

- `POST /api/v1/auth/login`
- `GET /api/v1/session`
- `POST /api/v1/auth/logout`
- HttpOnly session cookie
- `auth_sessions` records in D1
- PBKDF2 password hashing
- Legacy bcrypt verification and one-time PBKDF2 rehash
- Super Admin sessions use an 8-hour lifetime

Teacher invite flow implemented:

- Admin generates a single-use invite link
- Link expires after 7 days
- Teacher opens `/accept-invite?token=...`
- Teacher sets a password of at least 12 characters
- Password is stored with PBKDF2

Still pending:

- iOS bearer token endpoints
- Device/session listing UI
- Idle timeout enforcement
- CSRF middleware for cookie-authenticated mutations
- Rate limiting and lockout
- Automatic invite delivery by email or WhatsApp

---

## Open decisions

- Whether to add biometric unlock for the iOS app.
- Whether email verification is required before first login.
- Email provider for password reset.
- Whether KV is used as a session cache or D1 is queried directly.
- When to add OAuth 2.1 + PKCE, if third-party or SSO access appears.
