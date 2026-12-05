# Sprint 2 Verification Record

## Automated Backend Tests (`mvn test`) — 17 / 17 Passed
- `AuthIntegrationTest` (5 tests) — Company-created onboarding, setup/reset tokens, BCrypt 72-byte limit, 5-attempt lockout, refresh cookie rotation, `403` RBAC on `/api/v1/users`.
- `DocumentQuarantineIntegrationTest` (6 tests) — Clean upload promotion (`ACCEPTED`), **T2** EICAR rejection & disk purge (`REJECTED`), **T3** ClamAV unavailable quarantine hold (`PENDING_SCAN`, download blocked `409`, Admin `POST /api/v1/documents/{id}/rescan`), `400` invalid extension, `413` >10 MB, and cross-user isolation (`404`).
- `ClamAvAdapterTest` (2 tests) — TCP `zINSTREAM\0` chunk framing + zero-terminator verification and `OK` / `FOUND` / closed-port `UNAVAILABLE` parsing.
- `HealthControllerTest` (2 tests) & `ResendEmailAdapterTest` (2 tests) — Existing Sprint 0–1 suite.

## Automated Frontend Build (`npm run build`)
- `tsc -b && vite build` verifies strict TypeScript compilation and Vite production bundling across Landing, Auth, Workspace Overview, Documents Upload/Table/Details, HR/Admin People Directory, and Admin Quarantine Monitor.
