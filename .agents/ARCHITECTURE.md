# System architecture

## Style
Component-based client-server system. The backend is a modular monolith using Ports and Adapters.

## Overview
```mermaid
flowchart TD
  UI[React + TS + Vite Web UI] -->|REST + JWT| API[Spring Boot API]
  EXT[External systems] -->|REST + API key| API
  API --> BIZ[Business modules]
  BIZ --> PORTS[Ports]
  AD[Adapters] -.implement.-> PORTS
  AD --> C[ClamAV]
  AD --> T[Apache Tika]
  AD --> OCR[Tesseract OCR]
  AD --> N[ntfy]
  AD --> F[Local file storage]
  AD -->|Webhook| EXT
  BIZ --> DB[(PostgreSQL)]
```

## Backend modules
| Module | Responsibility |
|---|---|
| document | Upload, status, search, processing; `VirusScanner`, `TextExtractor`, `OcrExtractor`, `FileStorage` ports |
| user | Login, users, API clients |
| notification | Notifications, transactional email (`EmailSender`), and retries; `Notifier`, `EmailSender`, and `WebhookSender` ports |
| audit | Audit logs |
| integration | Adapters: `clamav`, `tika`, `tesseract`, `ntfy`, `resend`, `webhook`, `storage` |
| common | Security, errors, configuration (`application.properties`), health |

Database access uses Spring Data repositories inside each module.

## Deployment
| Part | Stack / Config | Runs | Port |
|---|---|---|---|
| Backend | Java 21, Spring Boot, Maven, `application.properties` | Native | 8080 |
| Frontend | Node, React, TypeScript, Vite | Native | 5173 |
| PostgreSQL | Reused database | Docker | 5432 |
| ClamAV | Reused malware scanner | Docker | 3310 |
| Apache Tika | Reused text extractor (standard image, without bundled OCR) | Docker | 9998 |
| Tesseract OCR | Reused OCR server (`hertzg/tesseract-server`) | Docker | 8884 |
| ntfy | Reused notification server | Docker | 8090 |

## Processing flow
Validate, quarantine, scan with ClamAV, then reject infected files, or extract text with Apache Tika (falling back to Tesseract OCR for images and scanned PDFs where Tika returns empty/insufficient text or fails), store file and metadata, notify, and audit.
Failure handling is in `.agents/skills/problem-statement/SKILLS.md` section 12.

## Decisions
- Modular monolith: simpler than microservices for this scope.
- Ports and Adapters: components can be replaced and tested.
- Backend and frontend are independent projects that share only the REST API.
