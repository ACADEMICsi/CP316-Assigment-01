# SKILLS.md: Secure Document Submission System (SDSS)

CBSE project specification — **Sprint Plan, Revision 3** (Scope: a construction company, 4–8 December 2026; due Wednesday 9 December 2026, 9:00 a.m.).

## 1. Problem and scope

In a construction company, contracts, invoices, staff files and project documents are spread across email, laptops and separate systems. Files may carry malware, copies differ, and people may see documents that are not theirs.

**Solution:** SDSS is the company's **central document library**. People and company systems store a document once, and only permitted people and systems can find, read or attach it.

- **In scope:** onboarding (people and systems), department/collection permissions, upload, malware scanning, text extraction + OCR, permission-filtered search, retrieval, attaching by reference, notifications, audit, health monitoring.
- **Out of scope:** building the marketing, finance or procurement systems, e-signatures, approval workflows and payments. For the demo, small scripts act as those systems.

## 2. Main use cases

| ID | Use case | Flow | Who gets access |
|---|---|---|---|
| UC-A | A system stores a signed client contract | The marketing system uploads the contract with its deal number | Marketing, Finance system, Finance officers, Executives |
| UC-B | A person uploads a supplier invoice | A procurement officer uploads it in the SDSS web app | Procurement, Finance |
| UC-C | Attach from the library | The procurement system links the stored invoice to a purchase order, without a second copy | Only callers already allowed to read it |
| UC-D | Another system verifies a document | The finance system searches by deal or invoice number and downloads | Finance system, within its grants |
| UC-E | Restricted staff file | HR uploads an employee letter and names the employee (`subject_person`) | HR, and that employee if enabled |

## 3. Departments, collections, and access matrix

**Access is denied unless granted.** Each document sits in one collection.  
Permissions: **`S`** = submit (and see own uploads), **`R`** = read all, **`M`** = manage.

| Collection | Marketing | Sales and Procurement | Finance | HR | Construction | Executives |
|---|---|---|---|---|---|---|
| Client Contracts | `M` | | `R` | | | `R` |
| Tenders | `M` | `S` | | | `R` | `R` |
| Invoices and Purchase Orders | | `M` | `R` | | | `R` |
| Finance Records | | | `M` | | | `R` |
| Employee Files | | | | `M` | | |
| Project and Site Documents | | `R` | | | `M` | `R` |

Plus a **`Sandbox`** collection for testing newly registered external systems before production grants.

- Within a department, the **Department Head** gets `M` and **Officers** get `S` and `R` as needed (the table shows each department's highest level).
- **The System Administrator manages the platform but cannot read documents without an explicit grant.**
- The same `AccessPolicy` check applies to search, details, extracted text, download, and attachment links. **Unauthorized document IDs return `404`.**

## 4. Functional and non-functional requirements

### Functional requirements
| ID | Requirement |
|---|---|
| FR1 | Company-created user onboarding (HR or Admin adds person with name, work email, department, position → group default permissions → one-time setup link); no public sign-up |
| FR2 | Department, collection, and grant-based access control enforced by one `AccessPolicy` service (`S`, `R`, `M`; deny by default; unauthorized IDs return `404`) |
| FR3 | External system onboarding (registration, collection-owner approval, admin activation, one-time expiring/rotatable/revocable API key, `Sandbox` testing) and `X-On-Behalf-Of` access narrowing |
| FR4 | Staff and permitted external systems submit documents (`PDF`, `DOCX`, `TXT`, `PNG`, `JPG`/`JPEG`; max 10 MB) with metadata (`collection`, `type`, `title`, `uploader`, `subject_person`, `external_reference`, `checksum`) |
| FR5 | Every file is stored in SeaweedFS `quarantine` bucket and scanned by ClamAV; infected files are deleted and marked `REJECTED`; clean files move to SeaweedFS `clean` bucket (`collection/year/month/UUID`) |
| FR6 | Clean files have text extracted via Apache Tika, with automatic fallback to Tesseract OCR Server for scanned PDFs and PNG/JPG images |
| FR7 | Permitted users and systems search by title, filename, external reference (deal/invoice/PO number), or extracted text, view details, and download files |
| FR8 | External systems attach existing library documents to business records by reference (`POST/GET /api/v1/documents/{id}/links`) without storing a second copy; links never grant access |
| FR9 | Users receive ntfy notifications and submitting external systems receive HMAC-signed webhooks; administrators view audit logs and live component health |

### Non-functional requirements
| ID | Requirement | How to check |
|---|---|---|
| NFR1 Security | Passwords (15–64 chars, BCrypt <=72 bytes) and API keys hashed; 15m in-memory JWT + 7d HttpOnly SameSite=Strict refresh cookie; deny-by-default `AccessPolicy`; unauthorized IDs return `404` | Access tests (`T5`, `T9`–`T12`) |
| NFR2 Reliability | If ClamAV or storage is down, no unscanned file is accepted and the app keeps running | Stop containers (`T3`, `T4`, `T7`, `T8`) |
| NFR3 Performance | A clean 2 MB file is processed within 10 seconds on the demo PC after services are ready | Timed test (`T1`) |
| NFR4 Maintainability | Every external component sits behind a Java port interface (`FileStorage`, `VirusScanner`, `TextExtractor`, `OcrExtractor`, `Notifier`, `WebhookSender`, `EmailSender`) | Code review |

## 5. Components

| Component | Type | Runs | Interface | License | Source | Version |
|---|---|---|---|---|---|---|
| PostgreSQL | Reused | Docker | JDBC 5432 | PostgreSQL License | github.com/postgres/postgres | `17.12` (`postgres:17-alpine`) |
| SeaweedFS | Reused | Docker | S3 / HTTP 8333 | Apache 2.0 | github.com/seaweedfs/seaweedfs | `4.56` (`chrislusf/seaweedfs@sha256:01e431db...`, Go 1.27.4) |
| ClamAV | Reused | Docker | TCP 3310 | GPL v2 | github.com/Cisco-Talos/clamav | `1.5.5` (`clamav/clamav:1.5.5`, DB 28196) |
| Apache Tika Server | Reused | Docker (standard image, without bundled OCR) | REST 9998 | Apache 2.0 | github.com/apache/tika | `3.4.0.0` (`apache/tika:3.4.0.0`) |
| Tesseract OCR Server | Reused | Docker (`hertzg/tesseract-server`) | REST 8884 | Apache 2.0 (Tesseract) / MIT (server wrapper) | github.com/tesseract-ocr/tesseract & github.com/hertzg/tesseract-server | Tesseract `5.5.1` (`leptonica-1.86.0`; pinned digest `sha256:29f62caf...`) |
| ntfy | Reused | Docker | REST 8090 | Apache 2.0 / GPL v2 | github.com/binwiederhier/ntfy | `v2.38.3` (`binwiederhier/ntfy:v2.38.3`) |
| Resend *(optional email)* | Reused SaaS API | Cloud REST | HTTPS 443 | SaaS REST API | resend.com | Optional (`RESEND_API_KEY`; falls back to manual copyable link) |
| Mailpit | Considered alternative | Not integrated | SMTP 1025 | MIT | github.com/axllent/mailpit | Not integrated |
| Document Processing Service | New | Native, Java 21, Spring Boot, Maven (`application.properties`) | REST 8080 | Own | Group repo | 1.0.0 |
| Web UI | New | Native, Node, React, TypeScript, Vite, Tailwind CSS | Browser 5173 | Own | Group repo | 1.0.0 |

**Selection criteria:** documented API, open-source license, active maintenance, works with Java, runs locally in Docker, replaceable behind a port interface.

## 6. Component interactions

```mermaid
flowchart LR
  UI[React + TS + Vite Web UI] -->|REST + JWT| API[Document Processing Service]
  EXT[External systems] -->|REST + X-API-Key + X-On-Behalf-Of| API
  API -->|FileStorage: S3/HTTP :8333| SW[SeaweedFS]
  API -->|VirusScanner: TCP :3310| CLAM[ClamAV]
  API -->|TextExtractor: REST :9998| TIKA[Apache Tika]
  API -->|OcrExtractor: REST :8884| TESS[Tesseract OCR]
  API -->|Notifier: REST :8090| NTFY[ntfy]
  API -->|EmailSender: HTTPS| RESEND[Resend optional]
  API -->|JDBC :5432| DB[(PostgreSQL)]
  API -->|WebhookSender: HTTPS + HMAC| EXT
```

```java
public interface FileStorage { void putQuarantine(String key, InputStream data, long size, String contentType); InputStream get(String bucket, String key); void moveToClean(String key); void delete(String bucket, String key); }
public interface VirusScanner { ScanResult scan(InputStream file); }
public interface TextExtractor { String extract(InputStream file); }
public interface OcrExtractor { String extractText(Path file, String mimeType); }
public interface Notifier { void send(String topic, String title, String message); }
public interface EmailSender { EmailSendResult send(String toEmail, String subject, String htmlBody, String textBody); }
```

## 7. Workflow and data flow

1. Caller submits file (`PDF`, `DOCX`, `TXT`, `PNG`, `JPG`/`JPEG`; max 10 MB) with metadata (`collection`, `type`, `title`, `subject_person`, `external_reference`).
2. `AccessPolicy` checks caller permission (`S` or `M` on the target collection; if `X-On-Behalf-Of` is sent by a system, access is the intersection of system and person permissions).
3. Compute SHA-256 checksum and store object in SeaweedFS `quarantine` bucket under key `collection/year/month/UUID`.
4. Stream bytes to ClamAV (`VirusScanner`).
5. **Infected:** delete from `quarantine`, save status `REJECTED`, notify, audit.
6. **Clean:** move object to SeaweedFS `clean` bucket, then extract text:
   - `DOCX` / `TXT`: Apache Tika (`extraction_method = TIKA`).
   - `PNG` / `JPG`: Tesseract OCR Server (`extraction_method = TESSERACT_OCR`).
   - `PDF`: Apache Tika first; if extracted text is blank/insufficient (`< 20` trimmed chars) or Tika fails, rasterize pages (Apache PDFBox) and fall back to Tesseract OCR (`extraction_method = TESSERACT_OCR`).
7. Record metadata, `extraction_method`, and extracted text in PostgreSQL. Status: `ACCEPTED`.
8. Send ntfy notification and, for system uploads, an HMAC-signed webhook **only to the submitting system**.
9. Record audit log entry (recording both system and `X-On-Behalf-Of` user when present).

Statuses: `RECEIVED`, `PENDING_SCAN`, `ACCEPTED`, `REJECTED`.  
Extraction methods: `TIKA`, `TESSERACT_OCR`, `PENDING`, `FAILED`.

## 8. Key REST API (`/api/v1`)

| Method | Path | Purpose |
|---|---|---|
| POST | `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/forgot-password`, `/auth/setup-password` | Session and password lifecycle |
| GET | `/auth/me` | Current user profile |
| GET, POST, PATCH | `/users`, `/users/{id}/reset-link` | HR/Admin people onboarding, department/position updates, disable, reset |
| GET | `/departments`, `/groups` | Company departments and permission groups |
| GET, POST | `/collections`, `/grants` | Collection management and explicit/time-bound grants |
| POST, GET | `/system-registrations`, `/system-registrations/{id}/approve`, `/reject` | External system onboarding and collection-owner approval |
| GET, POST, DELETE | `/api-clients`, `/api-clients/{id}/rotate` | Expiring/rotatable/revocable API keys and webhooks |
| POST | `/documents` | Submit a file with metadata |
| GET | `/documents`, `/documents/{id}`, `/documents/{id}/file` | Permission-filtered search, details, download (`404` if unauthorized) |
| POST, GET | `/documents/{id}/links` | Attach document by reference to a business record |
| GET | `/audit-logs`, `/health` | Audit trail and live 6-component health |

## 9. Exception handling

| Failure | System response |
|---|---|
| SeaweedFS (storage) down | Return `503`; accept nothing |
| ClamAV down | Keep file in `quarantine` as `PENDING_SCAN` (not downloadable); retry |
| Tika down or fails | Fall back to Tesseract OCR for PDFs if available; otherwise accept clean file, mark `extraction_method = PENDING`, retry |
| Tesseract OCR down or fails | Accept clean file, mark `extraction_method = PENDING`, retry |
| ntfy down | Keep document result; retry notification |
| Webhook fails | Retry up to 3 times; log it |
| Database down | Return `503`; delete any temporary object in quarantine |
| Invalid type or size | Return `400` or `413` |
| Unauthorized document ID | Return `404` |

## 10. Integration tests (`T1`–`T13`)

| ID | Test | Expected |
|---|---|---|
| T1 | Clean PDF | `ACCEPTED` and searchable |
| T2 | EICAR test file | `REJECTED` and removed from quarantine |
| T3 | ClamAV stopped | `PENDING_SCAN`; no download |
| T4 | Tika stopped | `ACCEPTED`; extraction `PENDING` or OCR fallback |
| T5 | Wrong, expired, or revoked API key | `401` |
| T6 | Scanned invoice (PDF or PNG/JPG) | Text read by Tesseract OCR and searchable |
| T7 | Tesseract stopped | `ACCEPTED`; extraction `PENDING` |
| T8 | SeaweedFS storage stopped | `503`; nothing accepted |
| T9 | Employee opens another employee's file | `404` |
| T10 | HR searches Client Contracts | No results |
| T11 | Finance system reads a Marketing contract | Allowed, and audited |
| T12 | System acts for a user without access (`X-On-Behalf-Of`) | `404` |
| T13 | Webhook after a system upload | Only the submitting system receives it |

## 11. Sprints, priorities, team ownership, and demo (4–8 Dec 2026)

| Sprint & Date | Build (backend + screens) | Done when |
|---|---|---|
| **0. Setup** (4 Dec) | Update specs and UML diagram; Docker Compose with **6** pinned images (incl. SeaweedFS); Spring Boot & React skeletons | All 6 components pass smoke tests; real versions & licenses recorded |
| **1. People** (4 Dec) | Login, users, departments, positions, setup link, forgot password, disable account (no public sign-up) | Disabled user cannot log in; staff get `403` on admin pages |
| **2. Access and systems** (5 Dec) | Collections, groups, grants, single `AccessPolicy` service, system registration, approval, expiring API keys, `X-On-Behalf-Of` | Access table in Section 3 is seeded and tested |
| **3. Intake** (5–6 Dec) | Upload by web & API, SeaweedFS (`quarantine`/`clean`), ClamAV, statuses | `T1`, `T2`, `T3`, `T8` pass |
| **4. Library** (6 Dec) | Tika, Tesseract, permission-filtered search, details, download, attach links | `UC-A`–`UC-E` work; access tests (`T4`, `T6`, `T7`, `T9`–`T12`) pass |
| **5. Notify** (7 Dec) | ntfy messages, HMAC-signed webhooks to submitting system | `T13` passes |
| **6. Operate** (7 Dec) | Audit log UI, 6-component health page, background retries | Each component stopped & recovered; results recorded |
| **7. Submit** (8 Dec) | Feature freeze; report (max 15 pages), evidence, 5–10 min demo rehearsal | Final checklist complete (due Wed 9 Dec, 9:00 a.m.) |

### Priority if time runs short
- **Must:** Login, users, departments, collections, grants, API keys, upload, scan, storage (SeaweedFS), Tika, search, download, ntfy, tests, report.
- **Should:** Attach links, system approval screens, Tesseract, audit and health pages.
- **Cut first:** On-behalf-of, webhooks, automatic retries, access end dates. *(If dropped, remove from diagram, tests, and report.)*

### Team ownership (5 members)
1. **Member 1:** Infrastructure, login, users, departments
2. **Member 2:** Collections, grants, system onboarding, access tests
3. **Member 3:** SeaweedFS, ClamAV, upload
4. **Member 4:** Tika, Tesseract, search, download, links
5. **Member 5:** ntfy, webhooks, audit, health, report coordination

### Demo story (5–10 minutes)
1. Register the Marketing and Finance systems and approve their access.
2. Marketing demo script uploads a signed contract; Finance script retrieves it.
3. Procurement officer uploads a scanned invoice; Procurement script attaches it to a purchase order.
4. HR searches for the contract and sees nothing.
5. Upload the EICAR file (`REJECTED`), then stop ClamAV and show `PENDING_SCAN`.
