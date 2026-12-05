# SDSS Frontend — Web UI

React 19, TypeScript, Vite 6, Tailwind CSS v4, and Phosphor Icons (`@phosphor-icons/react`). Runs natively on port `5173`.

## Pages & Architecture
- **Public & Auth:**
  - `src/pages/LandingPage.tsx` — Modern SaaS construction document vault landing page using `Plus Jakarta Sans`, artistic aurora gradient meshes, launch & scroll-reveal animations (`Reveal`), layered bezel-framed visual previews, 3D tactile buttons, interactive 6-department access matrix, and dark-mode contrast band (`Log in` CTA only, no public sign-up).
  - `src/pages/LoginPage.tsx`, `ForgotPasswordPage.tsx`, `SetPasswordPage.tsx` — Split architectural auth screens (framed security image on the left, auth card on the right, matching `Plus Jakarta Sans` typography and 3D action buttons) wired to in-memory 15-min JWT + `HttpOnly` refresh cookie sessions.
- **Post-Login Shell & Dual Light/Dark Theme (`src/theme/ThemeContext.tsx`, `src/components/AppShell.tsx`):**
  - Persisted Light/Dark mode toggle (`Dark` obsidian `#090d16` default matching the Landing Page dark showcase, and CleanShot frosted glass `Light` theme) in the sidebar and mobile header across every Workspace and Admin view.
  - `src/components/AdminVisuals.tsx` — Dual-theme animated aurora + radar grid backdrop (`ShellBackdropArtwork`), interactive SVG department bar chart, lifecycle donut ring, ClamAV spline payload telemetry chart, and animated TCP `INSTREAM` quarantine pipeline diagram.
- **Document Workspace:**
  - `src/pages/DashboardPage.tsx` — Submission KPI cards, live ClamAV payload trend & quarantine pipeline charts, recent submissions table, and department/position placement card.
  - `src/pages/DocumentsPage.tsx` & `src/components/UploadForm.tsx` — Drag-and-drop uploader (`PDF`, `DOCX`, `TXT`, `PNG`, `JPG/JPEG`; max 10 MB), gradient progress bar, rejection errors, searchable/filterable/sortable documents table, and gated downloads (`ACCEPTED` only).
  - `src/pages/DocumentDetailsPage.tsx` & `src/components/DocumentProcessingTimeline.tsx` — Reusable 6-stage vertical verification timeline across Upload Gateway, ClamAV, Tika, Tesseract OCR, Clean Vault, and ntfy.
- **Administrator & HR Console:**
  - `src/pages/AdminUsersPage.tsx` — Personnel KPI cards, live department headcount bar chart, SVG lifecycle ring chart, search/department/status filters, onboarding, transfers, disable/enable accounts, and one-time setup/reset links.
  - `src/pages/AdminSecurityPage.tsx` — ClamAV quarantine KPIs, interactive spline payload & verdict chart, animated TCP `INSTREAM :3310` pipeline schematic, verdict filters, and one-click `Rescan` for `PENDING_SCAN` files.

## Commands
```powershell
cd frontend
npm.cmd install
npm.cmd run dev     # Vite dev server on http://localhost:5173 (proxies /api to :8080)
npm.cmd run build   # tsc -b && vite build
```
