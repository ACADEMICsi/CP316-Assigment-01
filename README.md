# Secure Document Submission System (SDSS)

Component-Based Software Engineering (CBSE) project — **central document library for a construction company** (**Revision 3**), integrating **six** reused open-source Docker components (**PostgreSQL**, **SeaweedFS**, **ClamAV**, **Apache Tika**, **Tesseract OCR**, and **ntfy**) plus optional transactional email (**Resend**) with two newly developed native applications (**Spring Boot** backend and **React + TypeScript + Vite** frontend).

## Current Implementation Status

| Milestone | Scope | Status |
|---|---|---|
| **Sprint 0 — Setup** | Revision 3 specs, UML Component Diagram (`docs/diagrams/`), Docker Compose (`infra/`), Spring Boot & Vite skeletons, smoke-test screenshots (`docs/evidence/sprint-0-infra/`) | Completed |
| **Sprint 1 — People & Auth** | Company-created onboarding (`INVITED`/`ACTIVE`/`DISABLED`), 7 construction departments & positions, Flyway `V1`–`V2`, 15m in-memory JWT + 7d `HttpOnly` refresh cookie, forgot/setup password, Resend email adapter, HR/Admin People directory | Completed |
| **Sprint 2 — Access & Systems** | Deny-by-default `AccessPolicy`, collections/grants, system onboarding, expiring API keys, developer portal, and `X-On-Behalf-Of` access narrowing | Implemented |
| **Sprint 3 — Intake** | Document upload, validation, quarantine, ClamAV scanning, rejection and pending-scan handling | Implemented |
| **Sprint 4 — Library** | SeaweedFS storage, Tika extraction, Tesseract OCR fallback, permission-filtered search, download, and document links | Implemented |
| **Sprint 5 — Notifications & Webhooks** | ntfy lifecycle notifications, signed HMAC-SHA256 webhooks to the submitting API client, encrypted webhook secrets, delivery history, and admin/developer delivery views | Implemented; live Docker evidence pending |
| **Sprint 6 — Operate** | Admin Audit Logs API & UI (`/admin/audit`), live 6-component Health probes (`/api/v1/health/components`, `/admin/health`), automatic 3x webhook retries, Admin single & batch retry queues (scans, extractions, notifications), Crimson brand logo/favicon, and processing timeline fixes | Implemented; live Docker evidence pending |
| **Sprint 7 — Finalize** | End-to-end live demo screenshots, final IEEE/CBSE report, presentation slides | Next |

---

## Architecture Overview

### Reused Open-Source Components (`infra/docker-compose.yml`)
| Component | Port / Interface | Role |
|---|---|---|
| **PostgreSQL** | `5432` (JDBC) | Users, departments, sessions, audit logs, document metadata |
| **SeaweedFS** | `8333` (S3 / HTTP) | Object storage (`quarantine` and `clean` buckets) |
| **ClamAV** | `3310` (TCP `INSTREAM`) | Malware scanning on every uploaded file |
| **Apache Tika Server** | `9998` (REST) | Text extraction for PDF, DOCX, TXT |
| **Tesseract OCR Server** | `8884` (REST) | OCR for images and scanned PDFs when Tika returns insufficient text |
| **ntfy** | `8090` (REST) | Safe document lifecycle notifications; failures are recorded without failing uploads |

### Newly Developed Native Applications
| Component | Stack | Port |
|---|---|---|
| **Document Processing Service** | Java 21, Spring Boot 3.4.5, Maven, `application.properties`, Flyway | `8080` |
| **Web UI** | React 19, TypeScript, Vite 6, Tailwind CSS v4, Phosphor Icons | `5173` |

---

## Quick Start

### 1. Configure Environment Variables
```powershell
Copy-Item infra\.env.example infra\.env
# Set DB_PASSWORD, JWT_SECRET (>= 32 chars), WEBHOOK_ENCRYPTION_KEY, ADMIN_EMAIL, ADMIN_PASSWORD, etc.
```

### 2. Start Docker Services
```powershell
docker compose -f infra/docker-compose.yml --env-file infra/.env up -d
docker compose -f infra/docker-compose.yml ps
```

### 3. Run Spring Boot Backend (Port `8080`)
```powershell
$env:JAVA_HOME = "C:\Program Files\Java\jdk-21"
cd backend
mvn spring-boot:run
```
- Swagger UI: `http://localhost:8080/swagger-ui.html`
- OpenAPI JSON: `http://localhost:8080/v3/api-docs`

### 4. Run React + Vite Frontend (Port `5173`)
```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```
Open `http://localhost:5173`. Vite proxies `/api/*` to `http://localhost:8080`.

---

## Implemented REST API (`/api/v1`)

| Method | Path | Access | Purpose |
|---|---|---|---|
| `POST` | `/auth/login`, `/auth/refresh`, `/auth/logout` | Public / Cookie | 15-min JWT + rotating `HttpOnly` refresh session |
| `POST` | `/auth/forgot-password`, `/auth/setup-password` | Public / Token | Single-use 24h setup and 60m reset flows |
| `GET` | `/auth/me`, `/departments` | Authenticated | Current user profile and construction departments |
| `GET, POST, PATCH` | `/users`, `/users/{id}/reset-link` | HR or `ADMIN` | Company-created onboarding, transfers, disable, reset links |
| `POST` | `/documents` | Authenticated | Upload (`PDF`, `DOCX`, `TXT`, `PNG`, `JPG/JPEG`; max 10 MB) -> quarantine -> ClamAV scan |
| `GET` | `/documents`, `/documents/{id}` | Document `AccessPolicy` | Permission-filtered search and document metadata |
| `GET` | `/documents/{id}/text` | Permitted document reader | Read extracted text under document access policy |
| `GET` | `/documents/{id}/file` | Document `AccessPolicy` | Download verified file (blocked with `409` unless `ACCEPTED`) |
| `POST` | `/documents/{id}/rescan` | `ADMIN` or collection manager | Retry ClamAV scan on `PENDING_SCAN` quarantined files |
| `POST` | `/documents/{id}/extract` | Document owner or permitted reader | Retry text extraction for an accepted document |
| `GET` | `/documents/{id}/links` | Permitted document reader | List links to external business records |
| `GET` | `/notifications/deliveries` | `ADMIN` only | Recent ntfy and webhook delivery status |
| `POST` | `/notifications/deliveries/{id}/retry`, `/notifications/deliveries/retry-failed` | `ADMIN` only | Retry individual or all failed ntfy/webhook deliveries |
| `GET` | `/documents/pending-extraction` | `ADMIN` only | List accepted documents awaiting text extraction retry |
| `POST` | `/documents/retry-pending-scans`, `/documents/retry-pending-extractions` | `ADMIN` only | Batch retry ClamAV scans or Tika/Tesseract extractions |
| `GET` | `/developer/deliveries` | Signed-in developer | Webhook deliveries for the developer’s own API clients |
| `GET` | `/audit-logs`, `/audit-logs/actions` | `ADMIN` only | Filterable audit trail and distinct action list |
| `GET` | `/health` | Public | Minimal backend liveness check |
| `GET` | `/health/components` | `ADMIN` only | Live health probes for all 6 reused services + retry queue counts |

When an API client is activated with a webhook URL, SDSS returns its `whsec_...` signing secret once. The secret is encrypted at rest; configure `WEBHOOK_ENCRYPTION_KEY` in `infra/.env`. Webhook payloads contain document metadata only, never file content or extracted text.

---

## Verification & Repository Layout
- **Backend tests:** `$env:JAVA_HOME="C:\Program Files\Java\jdk-21"; cd backend; mvn.cmd test`
- **Frontend build:** `cd frontend; npm.cmd run build`
- **Directory structure:**
  - `.agents/` — Revision 3 specs (`SKILLS.md`, `ARCHITECTURE.md`, `AUTH.md`, `ACCESS.md`, `RULES.md`)
  - `backend/` — Spring Boot modular monolith (`com.sdss.user`, `com.sdss.document`, `com.sdss.audit`, `com.sdss.integration`, `com.sdss.common`)
  - `frontend/` — React + TypeScript + Vite Web UI (Landing, Auth, Workspace Overview, Documents Upload/Table/Timeline, HR/Admin People Directory, Admin Quarantine Monitor)
  - `infra/` — Docker Compose setup and `.env.example`
  - `docs/` — UML component diagrams, infrastructure screenshots, challenges log, and sprint verification checklists (`docs/evidence/sprint-5-notify/README.md` tracks remaining live checks)
  - `CONTRIBUTING.md` — Git feature-branch + PR workflow and Conventional Commits guide
