# SDSS Frontend — Web UI

React 19, TypeScript, Vite 6, Tailwind CSS v4, and Phosphor Icons (`@phosphor-icons/react`). Runs natively on port `5173`.

## Pages & Architecture
- **Public & Auth:**
  - `src/pages/LandingPage.tsx` — Modern SaaS construction document vault landing page using `Plus Jakarta Sans`, artistic aurora gradient meshes, launch & scroll-reveal animations (`Reveal`), layered bezel-framed visual previews, 3D tactile buttons, interactive 6-department access matrix, and dark-mode contrast band (`Log in` CTA only, no public sign-up).
  - `src/pages/LoginPage.tsx`, `ForgotPasswordPage.tsx`, `SetPasswordPage.tsx` — Split architectural auth screens (framed security image on the left, auth card on the right, matching `Plus Jakarta Sans` typography and 3D action buttons) wired to in-memory 15-min JWT + `HttpOnly` refresh cookie sessions.
- **Post-Login Workspace (Light Theme):**
  - `src/pages/DashboardPage.tsx` — Live submission KPIs, recent submissions table, department/position placement card.
  - `src/pages/DocumentsPage.tsx` & `src/components/UploadForm.tsx` — Drag-and-drop uploader (`PDF`, `DOCX`, `TXT`, `PNG`, `JPG/JPEG`; max 10 MB), progress bar, rejection errors, searchable/filterable/sortable documents table, and gated downloads (`ACCEPTED` only).
  - `src/pages/DocumentDetailsPage.tsx` & `src/components/DocumentProcessingTimeline.tsx` — Reusable 6-stage vertical verification timeline across Upload Gateway, ClamAV, Tika, Tesseract OCR, Clean Vault, and ntfy.
- **Administrator & HR Console (Dark Navy Theme):**
  - `src/pages/AdminUsersPage.tsx` — Onboard people, transfer departments/positions, disable/enable accounts, and issue one-time setup/reset links.
  - `src/pages/AdminSecurityPage.tsx` — ClamAV quarantine telemetry and one-click `Rescan` for `PENDING_SCAN` files.

## Commands
```powershell
cd frontend
npm.cmd install
npm.cmd run dev     # Vite dev server on http://localhost:5173 (proxies /api to :8080)
npm.cmd run build   # tsc -b && vite build
```
