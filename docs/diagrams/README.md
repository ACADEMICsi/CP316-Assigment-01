# System Component Diagram & Interface Specification (Revision 3)

This folder contains the formal UML Component Diagram for **Assignment 1 — Task 3** (aligned with **Sprint Plan, Revision 3**: construction company central document library).

- **Formal UML 2.0 PlantUML source:** [`component-diagram.puml`](component-diagram.puml)  
  *(Render to PNG/SVG with PlantUML CLI, VS Code PlantUML extension, or `https://www.plantuml.com/plantuml` and save as `component-diagram.png` for the technical report.)*

## Overview Diagram

```mermaid
flowchart LR
  UI["<<New>> Web UI\n(React + TS + Vite :5173)"] -->|REST + JWT| API["<<New>> Document Processing Service\n(Java 21 + Spring Boot :8080)"]
  EXT["<<External>> Marketing / Finance / Procurement"] -->|REST + X-API-Key + X-On-Behalf-Of| API
  API -->|WebhookSender: HTTP POST + HMAC-SHA256| EXT
  API -->|FileStorage: S3/HTTP :8333| SW["<<Reused>> SeaweedFS 4.56"]
  API -->|VirusScanner: TCP INSTREAM :3310| CLAM["<<Reused>> ClamAV 1.5.5"]
  API -->|TextExtractor: HTTP PUT /tika :9998| TIKA["<<Reused>> Apache Tika 3.4.0"]
  API -->|OcrExtractor: HTTP POST /tesseract :8884| TESS["<<Reused>> Tesseract OCR 5.5.1"]
  API -->|Notifier: HTTP POST :8090| NTFY["<<Reused>> ntfy v2.38.3"]
  API -->|EmailSender: HTTPS optional| RESEND["<<External>> Resend API"]
  API -->|JDBC / SQL :5432| DB[("<<Reused>> PostgreSQL 17.12")]
```

## Component Interfaces & Data Exchange (Task 3 ii)

| Interface / Port | Consumer → Provider | Protocol & Endpoint | Data Exchanged | Timeout / Failure Policy |
|---|---|---|---|---|
| **REST + JWT** | Web UI → Document Processing Service | HTTP/REST JSON & `multipart/form-data` (`:8080/api/v1/*`) | Auth credentials, 15m in-memory JWT + 7d HttpOnly refresh cookie, people/department/collection/grant admin, uploads, permission-filtered search | Global handler returns structured JSON (`400`, `401`, `403`, `404` for unauthorized document IDs, `413`, `503`) |
| **REST + API Key (+ `X-On-Behalf-Of`)** | External Systems → Document Processing Service | HTTP/REST (`X-API-Key`, optional `X-On-Behalf-Of: user@company`) | Uploads (`POST /documents`), search/download (`GET /documents`), attach-by-reference links (`POST/GET /documents/{id}/links`), system onboarding (`/system-registrations`) | Wrong/expired/revoked key → `401`; access narrowed by `X-On-Behalf-Of` intersection; unauthorized IDs → `404` |
| **`FileStorage`** | `document` → SeaweedFS (`SeaweedFsAdapter`) | S3-compatible HTTP (`localhost:8333`), buckets `quarantine` & `clean` | Binary objects keyed by `collection/year/month/UUID` (never user filenames) | Strict timeout; if SeaweedFS is down, return `503` and accept nothing (`T8`) |
| **`VirusScanner`** | `document` → ClamAV (`ClamAvAdapter`) | TCP `INSTREAM` (`localhost:3310`) | Raw file byte chunks (`<= 10 MB`) → `OK` or `FOUND <signature>` | Timeout; if ClamAV is down, object stays in `quarantine` as `PENDING_SCAN` (no download, `T3`) |
| **`TextExtractor`** | `document` → Apache Tika (`TikaAdapter`) | HTTP `PUT /tika` with `Accept: text/plain` (`localhost:9998`) | Clean `PDF`, `DOCX`, `TXT` bytes → extracted UTF-8 plain text | Timeout; if text is blank/insufficient on a PDF or Tika fails, falls back to `OcrExtractor` or marks `PENDING` (`T4`) |
| **`OcrExtractor`** | `document` → Tesseract OCR Server (`TesseractOcrAdapter`) | HTTP `POST /tesseract` `multipart/form-data` (`localhost:8884`) | `PNG`/`JPG` image (or PDFBox-rendered PNG pages of a scanned PDF) + `options={"languages":["eng"]}` → JSON `data.stdout` | Timeout + page cap; if Tesseract fails/down, clean doc stays `ACCEPTED` with `extraction_method = PENDING` (`T7`) |
| **`Notifier`** | `notification` → ntfy (`NtfyAdapter`) | HTTP `POST /{topic}` (`localhost:8090`) | Title header + plain-text status alert (`ACCEPTED` / `REJECTED`) | Timeout; document result preserved and failed notification retried |
| **`WebhookSender`** | `notification` → Submitting External System (`HttpWebhookAdapter`) | HTTP `POST` with `X-SDSS-Signature` (HMAC-SHA256) | JSON document processing result sent **only to the submitting system** (`T13`) | Timeout; retries up to 3 times and logs outcome |
| **`EmailSender`** | `user` → Resend (`ResendEmailAdapter`, optional) | HTTPS `POST https://api.resend.com/emails` | One-time 24h setup links and 60m password reset links (HTML + text) | 8s timeout; falls back gracefully to copyable link in Admin/HR UI |
| **JDBC / SQL** | Business modules → PostgreSQL | TCP JDBC (`localhost:5432`) via Spring Data JPA + Flyway | Relational records (`departments`, `users`, `groups`, `collections`, `grants`, `system_registrations`, `api_clients`, `documents`, `document_links`, `notifications`, `audit_logs`) | If DB is down during upload, return `503` and remove quarantined object |
