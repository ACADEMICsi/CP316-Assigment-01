# Secure Document Submission System (SDSS)

Component-Based Software Engineering (CBSE) project — **central document library for a construction company** (**Revision 3**), integrating **six** reused open-source Docker components (**PostgreSQL**, **SeaweedFS**, **ClamAV**, **Apache Tika**, **Tesseract OCR**, and **ntfy**) plus optional transactional email (**Resend**) with two newly developed native applications (**Spring Boot** backend and **React + TypeScript + Vite** frontend).

## Current Implementation Status

| Milestone | Scope | Status |
|---|---|---|
| **Sprint 0 — Setup** | Revision 3 specs, UML Component Diagram (`docs/diagrams/`), Docker Compose (`infra/`), Spring Boot & Vite skeletons, smoke-test screenshots (`docs/evidence/sprint-0-infra/`) | Completed |
| **Sprint 1 — People & Auth** | Company-created onboarding (`INVITED`/`ACTIVE`/`DISABLED`), 7 construction departments & positions, Flyway `V1`–`V2`, 15m in-memory JWT + 7d `HttpOnly` refresh cookie, forgot/setup password, Resend email adapter, HR/Admin People directory | Completed |
| **Sprint 2 — Upload, Quarantine & ClamAV** | Flyway `V3` `documents` table, validation (`PDF`, `DOCX`, `TXT`, `PNG`, `JPG/JPEG`; max 10 MB; `400`/`413`), UUID storage via `FileStorage` (`LocalFileStorageAdapter`), `VirusScanner` -> `ClamAvAdapter` (TCP `3310` `INSTREAM`), fail-safe `PENDING_SCAN` quarantine, gated downloads, redesigned Landing/Auth/Workspace UI, `UploadForm`, `DocumentsPage`, `DocumentDetailsPage`, `DocumentProcessingTimeline`, and Admin `Quarantine Monitor` | Completed |
| **Next Sprints** | `AccessPolicy` collections/grants, SeaweedFS bucket adapter activation, Apache Tika + Tesseract OCR extraction, search, attach links, `ntfy` + HMAC webhooks, live health probes | Planned |

---

## Architecture Overview

### Reused Open-Source Components (`infra/docker-compose.yml`)
| Component | Port / Interface | Role |
|---|---|---|
| **PostgreSQL** | `5432` (JDBC) | Users, departments, sessions, audit logs, document metadata |
| **SeaweedFS** | `8333` (S3 / HTTP) | Object storage (`quarantine` and `clean` buckets) |
| **ClamAV** | `3310` (TCP `INSTREAM`) | Malware scanning on every uploaded file |
| **Apache Tika Server** | `9998` (REST) | Text extraction for PDF, DOCX, TXT *(next sprint)* |
| **Tesseract OCR Server** | `8884` (REST) | OCR fallback for scanned PDFs and PNG/JPG images *(next sprint)* |
| **ntfy** | `8090` (REST) | Acceptance/rejection alert dispatch *(next sprint)* |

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
# Set DB_PASSWORD, JWT_SECRET (>= 32 chars), ADMIN_EMAIL, ADMIN_PASSWORD, etc.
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
| `GET` | `/documents`, `/documents/{id}` | Owner or `ADMIN` | List/search documents and view sanitized scan metadata |
| `GET` | `/documents/{id}/file` | Owner or `ADMIN` | Download verified file (blocked with `409` unless `ACCEPTED`) |
| `POST` | `/documents/{id}/rescan` | `ADMIN` only | Retry ClamAV scan on `PENDING_SCAN` quarantined files |
| `GET` | `/health` | Public | Backend liveness check |

---

## Verification & Repository Layout
- **Backend tests:** `$env:JAVA_HOME="C:\Program Files\Java\jdk-21"; cd backend; mvn.cmd test`
- **Frontend build:** `cd frontend; npm.cmd run build`
- **Directory structure:**
  - `.agents/` — Revision 3 specs (`SKILLS.md`, `ARCHITECTURE.md`, `AUTH.md`, `ACCESS.md`, `RULES.md`)
  - `backend/` — Spring Boot modular monolith (`com.sdss.user`, `com.sdss.document`, `com.sdss.audit`, `com.sdss.integration`, `com.sdss.common`)
  - `frontend/` — React + TypeScript + Vite Web UI (Landing, Auth, Workspace Overview, Documents Upload/Table/Timeline, HR/Admin People Directory, Admin Quarantine Monitor)
  - `infra/` — Docker Compose setup and `.env.example`
  - `docs/` — UML component diagrams, Sprint 0 infrastructure screenshots, challenges log, and Sprint 2 verification checklists
  - `CONTRIBUTING.md` — Git feature-branch + PR workflow and Conventional Commits guide
