# Auth stage specification
This extends SKILLS.md (FR1, FR7, UC1, UC6). Where they differ on auth, this file wins.

## Registration model
No instant open sign-up. Two ways in:
1. Invite: an admin creates a user (name, email, role) and gets a one-time setup link.
2. Request access: a person submits name, email, department and reason. Status is PENDING until an admin approves or rejects it. Approval creates a setup link.

- When `RESEND_API_KEY` and `RESEND_FROM_EMAIL` are configured, SDSS emails the one-time setup or reset link automatically via the `EmailSender` port (`ResendEmailAdapter`). The admin also still receives the copyable link as a fallback if email delivery is unconfigured or fails.
- The admin must confirm the person's identity before approving.
- The requester can never choose a role. Default is STAFF.
- First admin: seeded at startup from ADMIN_EMAIL and ADMIN_PASSWORD, only if no admin exists.
- External systems do not register. An admin creates an API key, shown once.
- Forgot password: active users can request a one-time 60-minute reset link via `/forgot-password` (rate-limited, anti-enumeration, audited, sent via Resend). Administrators can also generate a reset link from `/admin/users` as a backup.

## User statuses
PENDING, INVITED, ACTIVE, REJECTED, DISABLED. Only ACTIVE users can log in.

## Passwords
- 15 to at least 64 characters allowed; spaces and paste allowed.
- No forced symbols or numbers; no scheduled expiry.
- Block common passwords. Store with BCrypt (limit 72 bytes: reject longer input with a clear message).

## Sessions
- Access token: JWT, 15 minutes, kept in memory only (never localStorage).
- Refresh token: random, 7 days, HttpOnly SameSite=Strict cookie, stored hashed, rotated on each use, revoked on logout, disable and password reset.
- Secure cookie flag on by default; configurable for local HTTP.
- Use the Vite proxy for /api in development. Check Origin on refresh and logout.

## Protection
- Setup and reset tokens: random, single use, expire in 24 hours, stored hashed.
- Rate limit login and access requests; temporary delay after 5 failed logins.
- Same login error for unknown email, wrong password or inactive account.
- Same response for new and duplicate access requests.
- Audit: login success and failure, request, approve, reject, invite, reset, disable.

## API (under /api/v1)
| Method | Path | Access |
|---|---|---|
| POST | /auth/login, /auth/refresh, /auth/logout | Public or cookie |
| GET | /auth/me | Logged in |
| POST | /auth/access-requests | Public |
| POST | /auth/forgot-password | Public |
| POST | /auth/setup-password | Valid token |
| GET | /access-requests | Admin |
| POST | /access-requests/{id}/approve, /reject | Admin |
| GET, POST, PATCH | /users | Admin |
| POST | /users/{id}/reset-link | Admin |

## Tables
users (id, name, email unique, department, password_hash nullable, role, status, request_reason, created_at),
account_tokens (id, user_id, type, token_hash, expires_at, used_at),
refresh_tokens (id, user_id, token_hash, expires_at, revoked_at), audit_logs.

## Screens
Landing, Login, Request access, Request submitted, Set password, Admin: access requests and users.

## Acceptance tests
- Pending, rejected and disabled users cannot log in.
- A setup link works once and fails after expiry.
- STAFF gets 403 on admin APIs.
- Logout revokes the refresh token.
