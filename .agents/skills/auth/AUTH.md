# Auth and people onboarding specification (Revision 3)
This aligns with `SKILLS.md` (Revision 3, Sprint 1: People and Sprint 2: Access and systems).

## Registration model (company-created only, no public sign-up)
There is **no public "Request access" page** and no open self-registration.

1. **People onboarding:** HR or the System Administrator creates the person with **name, work email, department, and position** (`HEAD`, `OFFICER`, `SYSTEM_ADMIN`).
2. **Default permissions:** Department and position place the person in a **group**, granting default collection permissions (`S`, `R`, `M`).
3. **One-time setup link:** Creating a person issues a single-use 24-hour setup token. When `RESEND_API_KEY` and `RESEND_FROM_EMAIL` are configured, SDSS emails the link via `EmailSender` (`ResendEmailAdapter`). The admin/HR user also receives the copyable link as a fallback if email delivery is unconfigured or fails.
4. **Extra access:** Additional collection access is requested from the collection owner and may carry an end date (Sprint 2).
5. **Moves and departures:** Changing a person's department/position or disabling their account updates access immediately and revokes active refresh tokens.
6. **First administrator:** Seeded at startup from `ADMIN_EMAIL` and `ADMIN_PASSWORD`, only if no `ADMIN` exists.
7. **External systems:** Onboarded through system registration + collection-owner approval + admin activation (Sprint 2), receiving a one-time expiring, rotatable, revocable API key.
8. **Forgot password:** Active users can request a one-time 60-minute reset link via `/forgot-password` (rate-limited, anti-enumeration, audited, sent via Resend). Administrators/HR can also issue a reset link from `/admin/users`.

## User statuses
`INVITED`, `ACTIVE`, `DISABLED`. Only `ACTIVE` users can log in.

## Passwords
- 15 to 64 characters allowed (up to 72 UTF-8 bytes for BCrypt; reject longer input with a clear message).
- Spaces and paste allowed; no forced symbols or numbers; no scheduled expiry.
- Block common passwords. Store with BCrypt.

## Sessions
- Access token: HS256 JWT, 15 minutes, kept in memory only (never `localStorage`).
- Refresh token: random 32-byte token, 7 days, `HttpOnly; SameSite=Strict` cookie, stored SHA-256 hashed, rotated on each use, revoked on logout, disable, and password reset.
- `Secure` cookie flag on by default; configurable (`COOKIE_SECURE=false`) for local HTTP.
- Use the Vite `/api` proxy in development. Check `Origin` on refresh and logout.

## Protection
- Setup tokens expire in 24 hours; self-service reset tokens expire in 60 minutes; both are single-use and stored SHA-256 hashed.
- Rate limit login and password reset requests; temporary lockout after 5 failed logins.
- Identical login error (`Invalid email or password`) for unknown email, wrong password, or inactive/disabled account.
- Identical forgot-password response for unknown, inactive, or active emails.
- Audit: login success/failure, logout, user onboarded, department/position updated, account disabled, password set, reset requested/created.

## API (under `/api/v1`)
| Method | Path | Access |
|---|---|---|
| POST | `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/forgot-password` | Public or cookie |
| GET | `/auth/me` | Logged in |
| POST | `/auth/setup-password` | Valid single-use token |
| GET | `/departments` | Logged in (HR / Admin) |
| GET, POST, PATCH | `/users` | HR or Admin |
| POST | `/users/{id}/reset-link` | HR or Admin |

## Tables (Sprint 1)
- `departments (id, code unique, name unique)`
- `users (id, name, email unique, department_id, department, position, password_hash nullable, role, status, created_at)`
- `account_tokens (id, user_id, type, token_hash, expires_at, used_at)`
- `refresh_tokens (id, user_id, token_hash, expires_at, revoked_at)`
- `audit_logs (id, actor, action, document_id, details, created_at)`

## Screens (Sprint 1)
Landing (construction company central document library, `Log in` only — no public Request access), Login, Forgot password, Set password, Account overview, HR/Admin People & Users directory.

## Acceptance tests (Sprint 1)
- Invited and disabled users cannot log in.
- A setup or reset link works once and fails after expiry.
- Non-HR `STAFF` gets `403` on `/api/v1/users`.
- Logout and account disable revoke active refresh tokens.
- HR or Admin can create a user with department and position and update department/position immediately.
