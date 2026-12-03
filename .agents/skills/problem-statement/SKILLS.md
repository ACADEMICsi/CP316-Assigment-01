# SKILLS.md: Secure Document Submission System (SDSS)

CBSE project description and build guide.

## 1. Problem

Organisations accept digital documents without checking them for malware. This puts systems and data at risk. Documents are also handled manually, so they are slow to process, hard to find, and senders get no feedback.

**Solution:** a system that scans each document, extracts its text, stores it, and notifies the right people. Administrators use it through a web app. Other company systems use it through a REST API.

## 2. Users (actors)

| Actor | Description |
|---|---|
| Staff user | Submits documents and tracks their status |
| Administrator | Manages users, API clients and documents |
| External system | HR, finance or other software that calls the API |

## 3. Functional requirements

| ID | Requirement |
|---|---|
| FR1 | Users log in; access depends on role (ADMIN, STAFF) |
| FR2 | Staff and external systems submit documents (`PDF`, `DOCX`, `TXT`, `PNG`, `JPG`/`JPEG`; max 10 MB) |
| FR3 | Every file is scanned for malware; infected files are rejected and not stored |
| FR4 | Text is extracted from clean documents using Apache Tika, with automatic OCR fallback to Tesseract OCR for scanned PDFs and image uploads |
| FR5 | Users search documents by file name or content |
| FR6 | Users are notified when a document is accepted or rejected |
| FR7 | Administrators manage users and API keys |
| FR8 | External systems submit documents, check status and receive webhooks |
| FR9 | Administrators view audit logs and component health |

## 4. Non-functional requirements

| ID | Requirement | How to check |
|---|---|---|
| NFR1 Security | Passwords and API keys are hashed; JWT for users; staff see only their own documents | Access tests |
| NFR2 Reliability | If a component is down, no unscanned file is accepted and the app keeps running | Stop a container and test |
| NFR3 Performance | A clean 2 MB file is processed within 10 seconds on the demo PC, after services are ready | Timed test |
| NFR4 Maintainability | Each external component sits behind a Java interface | Code review |

## 5. Components

| Component | Type | Runs | Interface | License | Source | Version |
|---|---|---|---|---|---|---|
| ClamAV | Reused | Docker | TCP 3310 | GPL v2 | github.com/Cisco-Talos/clamav | `1.5.5` (`clamav/clamav:1.5.5`, DB 28196) |
| Apache Tika Server | Reused | Docker (standard image, without bundled OCR) | REST 9998 | Apache 2.0 | github.com/apache/tika | `3.4.0.0` (`apache/tika:3.4.0.0`) |
| Tesseract OCR Server | Reused | Docker (`hertzg/tesseract-server`) | REST 8884 | Apache 2.0 (Tesseract) / MIT (server wrapper) | github.com/tesseract-ocr/tesseract & github.com/hertzg/tesseract-server | Tesseract `5.5.1` (`leptonica-1.86.0`; pinned digest `sha256:29f62caf...`) |
| ntfy | Reused | Docker | REST 8090 | Apache 2.0 / GPL v2 | github.com/binwiederhier/ntfy | `v2.38.3` (`binwiederhier/ntfy:v2.38.3`) |
| PostgreSQL | Reused | Docker | JDBC 5432 | PostgreSQL License | github.com/postgres/postgres | `17.12` (`postgres:17-alpine`) |
| Mailpit | Considered alternative | Not integrated | SMTP 1025 | MIT | github.com/axllent/mailpit | Not integrated |
| Document Processing Service | New | Native, Java 21, Spring Boot, Maven (`application.properties`) | REST 8080 | Own | Group repo | 1.0.0 |
| Web UI | New | Native, Node, React, TypeScript, Vite | Browser 5173 | Own | Group repo | 1.0.0 |

**Selection criteria:** documented API, open-source license, active maintenance, works with Java, runs locally, replaceable.

## 6. Component interactions

```mermaid
flowchart LR
  UI[React + TS + Vite Web UI] -->|REST + JWT| API[Document Processing Service]
  EXT[External systems] -->|REST + API key| API
  API -->|VirusScanner: TCP| CLAM[ClamAV]
  API -->|TextExtractor: REST| TIKA[Apache Tika]
  API -->|OcrExtractor: REST| TESS[Tesseract OCR]
  API -->|Notifier: REST| NTFY[ntfy]
  API -->|JDBC| DB[(PostgreSQL)]
  API -->|Webhook| EXT
```

This is an interaction overview. Draw the formal UML component diagram from it.

```java
public interface VirusScanner { ScanResult scan(InputStream file); }
public interface TextExtractor { String extract(InputStream file); }
public interface OcrExtractor { String extractText(Path file, String mimeType); }
public interface Notifier { void send(String topic, String title, String message); }
```

## 7. Use cases

| ID | Use case | Actor |
|---|---|---|
| UC1 | Log in | Staff, Admin |
| UC2 | Submit document | Staff, External system |
| UC3 | Check document status | Staff, Admin, External system |
| UC4 | Search and download documents | Staff, Admin |
| UC5 | Receive notification | Staff, Admin |
| UC6 | Manage users | Admin |
| UC7 | Manage API keys and webhooks | Admin |
| UC8 | View audit logs and health | Admin |
| UC9 | Receive webhook result | External system |

## 8. Requirement to use case mapping

| Requirement | Use cases |
|---|---|
| FR1 | UC1 |
| FR2 | UC2 |
| FR3 | UC2, UC3 |
| FR4 | UC2, UC4 |
| FR5 | UC4 |
| FR6 | UC5 |
| FR7 | UC6, UC7 |
| FR8 | UC2, UC3, UC7, UC9 |
| FR9 | UC8 |

## 9. Workflow and data flow

1. The user or external system sends a file (`PDF`, `DOCX`, `TXT`, `PNG`, `JPG`/`JPEG`; max 10 MB).
2. The service checks identity, file type and size.
3. The file goes to a temporary quarantine folder.
4. ClamAV scans it.
5. Infected: delete the file, save status `REJECTED`, notify, audit.
6. Clean: extract text:
   - `DOCX` / `TXT`: Apache Tika (`extraction_method = TIKA`).
   - `PNG` / `JPG`: Tesseract OCR Server (`extraction_method = TESSERACT_OCR`).
   - `PDF`: Apache Tika first; if extracted text is empty/insufficient (`< 20` trimmed chars, i.e., scanned PDF) or Tika fails, render PDF pages to PNG (via Apache PDFBox) and fall back to Tesseract OCR Server (`extraction_method = TESSERACT_OCR`).
7. Save the file on disk, and its details, `extraction_method`, and text in PostgreSQL. Status: `ACCEPTED`.
8. Send an ntfy notification and, for external systems, an HMAC-signed webhook.
9. Write an audit log entry.

Statuses: `RECEIVED`, `PENDING_SCAN`, `ACCEPTED`, `REJECTED`.
Extraction methods: `TIKA`, `TESSERACT_OCR`, `PENDING`, `FAILED`.

## 10. REST API

| Method | Path | Purpose |
|---|---|---|
| POST | /api/v1/auth/login | Get a JWT |
| POST | /api/v1/documents | Submit a file |
| GET | /api/v1/documents/{id} | Get status and details |
| GET | /api/v1/documents?q= | Search |
| GET | /api/v1/documents/{id}/file | Download |
| GET, POST, PATCH | /api/v1/users | Manage users |
| GET, POST, DELETE | /api/v1/api-clients | Manage keys and webhooks |
| GET | /api/v1/audit-logs | View logs |
| GET | /api/v1/health | Component health |

External systems send the `X-API-Key` header and see only their own documents. Document the API with OpenAPI (Swagger). Webhooks are signed with HMAC, and only administrators set their URLs.

## 11. Data model

| Table | Main fields |
|---|---|
| users | id, name, email, password_hash, role, active |
| api_clients | id, name, key_hash, webhook_url, webhook_secret (encrypted), active |
| documents | id, owner_user_id, api_client_id, file_name, type, size, path, status, extraction_method, text, created_at |
| notifications | id, document_id, channel, status, attempts |
| audit_logs | id, actor, action, document_id, created_at |

## 12. Exception handling

| Failure | System response |
|---|---|
| ClamAV down | Keep file in quarantine as `PENDING_SCAN` (not downloadable); retry |
| Tika down or fails | Fall back to Tesseract OCR for PDFs if available; otherwise accept the clean file, mark `extraction_method = PENDING`, and retry |
| Tesseract OCR down or fails | Accept the clean file, mark `extraction_method = PENDING`, and retry |
| ntfy down | Keep the document result; retry notification |
| Webhook fails | Retry up to 3 times; log it |
| Database down | Return `503`; delete the temporary file |
| Invalid type or size | Return `400` or `413` |

## 13. Integration tests

| ID | Test | Expected |
|---|---|---|
| T1 | Upload clean digital PDF | `ACCEPTED`, `extraction_method = TIKA`, text searchable, notification sent |
| T2 | Upload EICAR test file as TXT | `REJECTED`, file deleted, notification sent |
| T3 | Upload with ClamAV stopped | `PENDING_SCAN`, not downloadable; retried when ClamAV recovers |
| T4 | Upload digital DOCX/PDF with Tika stopped | `ACCEPTED`, `extraction_method = PENDING` (or OCR fallback for PDF), retried later |
| T5 | Call API with wrong `X-API-Key` | `401` |
| T6 | Upload scanned image-only PDF and PNG/JPG image | `ACCEPTED`, `extraction_method = TESSERACT_OCR`, OCR text searchable |
| T7 | Upload scanned PDF/image with Tesseract stopped | `ACCEPTED`, `extraction_method = PENDING`, retried when Tesseract recovers |

## 14. Run setup

- **Docker:** PostgreSQL (`5432`), ClamAV (`3310`), Apache Tika (`9998`, standard image), Tesseract OCR Server (`8884`, `hertzg/tesseract-server`), ntfy (`8090`) — pin all image versions.
- **Native Backend:** Java 21, Spring Boot, Maven (`pom.xml`), `application.properties` on port `8080`.
- **Native Frontend:** Node, React, TypeScript, Vite on port `5173`.
- Keep passwords and secrets in environment variables (never commit `.env`).
- ntfy: use access control and hard-to-guess topics outside a local demo.

## 15. Sprint build order (module-wise: Backend + Frontend + Deliverables)

Each sprint delivers both its backend module and matching React/TypeScript UI on a dedicated feature branch merged to `main` via reviewed Pull Request (see `CONTRIBUTING.md`):

1. **Sprint 0 — Specs, Manual Docker Infra & Skeleton:** Update specs/workflow, manually pull & smoke-test all 5 Docker services (capture Task 4(i) screenshots), draw UML Component Diagram, scaffold Maven Spring Boot & Vite React-TS shells.
2. **Sprint 1 — Authentication & User Management:** JWT login, BCrypt, role guards, `/api/v1/users` + React Login & Admin Users UI.
3. **Sprint 2 — Upload, Quarantine & ClamAV Scanning:** File validation, quarantine/local storage, `ClamAvAdapter`, `/api/v1/documents` upload/status/download + React Upload & Documents UI (`T2`, `T3`).
4. **Sprint 3 — Text Extraction (Tika), OCR Fallback (Tesseract) & Search:** `TikaAdapter`, `TesseractOcrAdapter` + PDFBox PDF-to-PNG rendering, search endpoint + React Search & Document Detail/OCR Preview UI (`T1`, `T4`, `T6`, `T7`).
5. **Sprint 4 — Notifications (ntfy), API Keys & HMAC Webhooks:** `NtfyAdapter`, `X-API-Key` auth, `HttpWebhookAdapter`, `/api/v1/api-clients` + React Admin API Clients UI (`T5`).
6. **Sprint 5 — Audit Logs, Component Health & Retry Resilience:** `/api/v1/audit-logs`, live `/api/v1/health` probing all 5 components, `@Scheduled` retry jobs + React Admin Audit Logs & Health Dashboard UI.
7. **Sprint 6 — Technical Report & Live Demo Rehearsal:** Finalize ≤15-page report, appendices, evidence bundle, and 5-member live demo script.
