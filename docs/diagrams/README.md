# System Component Diagram & Interface Specification

This folder contains the formal UML Component Diagram for **Assignment 1 — Task 3**.

- **Formal UML 2.0 PlantUML source:** [`component-diagram.puml`](component-diagram.puml)  
  *(Render to PNG/SVG with PlantUML CLI, VS Code PlantUML extension, or `https://www.plantuml.com/plantuml` and save the exported image here as `component-diagram.png` for the technical report.)*

## Overview Diagram

```mermaid
flowchart LR
  UI["<<New>> Web UI\n(React + TS + Vite :5173)"] -->|REST + JWT| API["<<New>> Document Processing Service\n(Java 21 + Spring Boot :8080)"]
  EXT["<<External>> External Systems"] -->|REST + X-API-Key| API
  API -->|WebhookSender: HTTP POST + HMAC-SHA256| EXT
  API -->|VirusScanner: TCP INSTREAM :3310| CLAM["<<Reused>> ClamAV 1.5.5"]
  API -->|TextExtractor: HTTP PUT /tika :9998| TIKA["<<Reused>> Apache Tika 3.4.0"]
  API -->|OcrExtractor: HTTP POST /tesseract :8884| TESS["<<Reused>> Tesseract OCR 5.5.1"]
  API -->|Notifier: HTTP POST :8090| NTFY["<<Reused>> ntfy v2.38.3"]
  API -->|JDBC / SQL :5432| DB[("<<Reused>> PostgreSQL 17.12")]
  API -->|FileStorage: Local FS| FS[("quarantine/ & uploads/")]
```

## Component Interfaces & Data Exchange (Task 3 ii)

| Interface / Port | Consumer → Provider | Protocol & Endpoint | Data Exchanged | Timeout / Failure Policy |
|---|---|---|---|---|
| **REST + JWT** | Web UI → Document Processing Service | HTTP/REST JSON & `multipart/form-data` (`:8080/api/v1/*`) | Auth credentials, JWT bearer tokens, uploaded files, document metadata, search queries, admin actions | Global exception handler returns structured JSON (`400`, `401`, `403`, `413`, `503`) |
| **REST + API Key** | External Systems → Document Processing Service | HTTP/REST with `X-API-Key` header (`:8080/api/v1/documents`) | Uploaded files (`multipart/form-data`), document status JSON (scoped to client's own docs) | Invalid/inactive key → `401 Unauthorized` |
| **`VirusScanner`** | `document` → ClamAV (`ClamAvAdapter`) | TCP `INSTREAM` (`localhost:3310`) | Raw file byte chunks (`<= 10 MB`) → `OK` or `FOUND <signature>` | Connect/read timeout; if ClamAV is down, file stays in quarantine as `PENDING_SCAN` (never accepted unscanned) |
| **`TextExtractor`** | `document` → Apache Tika (`TikaAdapter`) | HTTP `PUT /tika` with `Accept: text/plain` (`localhost:9998`) | Clean `PDF`, `DOCX`, `TXT` bytes → extracted UTF-8 plain text | Timeout; if text is blank/insufficient on a PDF or Tika fails, falls back to `OcrExtractor` or marks `PENDING` |
| **`OcrExtractor`** | `document` → Tesseract OCR Server (`TesseractOcrAdapter`) | HTTP `POST /tesseract` `multipart/form-data` (`localhost:8884`) | `PNG`/`JPG` image (or PDFBox-rendered PNG pages of a scanned PDF) + `options={"languages":["eng"]}` → JSON `data.stdout` text | Timeout + page cap; if Tesseract fails/down, clean file stays `ACCEPTED` with `extraction_method = PENDING` for retry |
| **`Notifier`** | `notification` → ntfy (`NtfyAdapter`) | HTTP `POST /{topic}` (`localhost:8090`) | Title header + plain-text status alert (`ACCEPTED` / `REJECTED`) | Timeout; document result is preserved and failed notification is retried |
| **`WebhookSender`** | `notification` → External Systems (`HttpWebhookAdapter`) | HTTP `POST` to admin-configured URL with `X-SDSS-Signature` (HMAC-SHA256) | JSON document processing result payload | Timeout; retries up to 3 times and logs outcome |
| **JDBC / SQL** | Business modules → PostgreSQL | TCP JDBC (`localhost:5432`) via Spring Data JPA + Flyway | Relational records (`users`, `api_clients`, `documents`, `notifications`, `audit_logs`) | If DB is down during upload, return `503` and delete temp file |
| **`FileStorage`** | `document` → Local Filesystem (`LocalFileStorageAdapter`) | Java NIO file operations | Temporary quarantined bytes (`quarantine/`) and permanent clean files (`uploads/`) keyed by UUID | Never trusts user-supplied filenames |
