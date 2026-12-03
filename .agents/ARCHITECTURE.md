# System architecture

## Style
Component-based client-server system for a construction company central document library. The backend is a modular monolith using Ports and Adapters.

## Overview
```mermaid
flowchart TD
  UI[React + TS + Vite Web UI] -->|REST + JWT| API[Spring Boot API]
  EXT[External systems] -->|REST + X-API-Key + X-On-Behalf-Of| API
  API --> BIZ[Business modules + AccessPolicy]
  BIZ --> PORTS[Ports]
  AD[Adapters] -.implement.-> PORTS
  AD --> SW[SeaweedFS :8333]
  AD --> C[ClamAV :3310]
  AD --> T[Apache Tika :9998]
  AD --> OCR[Tesseract OCR :8884]
  AD --> N[ntfy :8090]
  AD --> E[Resend optional]
  AD -->|HMAC Webhook| EXT
  BIZ --> DB[(PostgreSQL :5432)]
```

## Backend modules
| Module | Responsibility |
|---|---|
| `user` | Login, JWT/refresh sessions, company-created users, departments, positions, groups, system registrations, API clients |
| `access` *(or within `user`/`document`)* | Collections, grants, single `AccessPolicy` service (deny-by-default `S`/`R`/`M`, `X-On-Behalf-Of` intersection, `404` on unauthorized IDs) |
| `document` | Upload, quarantine/clean processing, search, retrieval, attach-by-reference links; `FileStorage`, `VirusScanner`, `TextExtractor`, `OcrExtractor` ports |
| `notification` | Notifications, transactional email, and retries; `Notifier`, `EmailSender`, and `WebhookSender` ports |
| `audit` | Audit logs (recording actor, external system, and `X-On-Behalf-Of` user) |
| `integration` | Adapters: `seaweedfs`, `clamav`, `tika`, `tesseract`, `ntfy`, `resend`, `webhook` |
| `common` | Security, global error handler, configuration (`application.properties`), 6-component health |

Database access uses Spring Data repositories inside each module.

## Deployment
| Part | Stack / Config | Runs | Port |
|---|---|---|---|
| Backend | Java 21, Spring Boot, Maven, `application.properties` | Native | 8080 |
| Frontend | Node, React, TypeScript, Vite, Tailwind CSS | Native | 5173 |
| PostgreSQL | Reused database (metadata, permissions, search) | Docker | 5432 *(host override via `DB_PORT`)* |
| SeaweedFS | Reused object storage (`quarantine` and `clean` buckets) | Docker | 8333 |
| ClamAV | Reused malware scanner | Docker | 3310 |
| Apache Tika | Reused text extractor (standard image, without bundled OCR) | Docker | 9998 |
| Tesseract OCR | Reused OCR server (`hertzg/tesseract-server`) | Docker | 8884 |
| ntfy | Reused notification server | Docker | 8090 |

## Processing flow
Check `AccessPolicy` permission, store in SeaweedFS `quarantine` (`collection/year/month/UUID`), scan with ClamAV, delete if infected (`REJECTED`) or move to SeaweedFS `clean`, extract text with Apache Tika (falling back to Tesseract OCR for images and scanned PDFs), record metadata/text in PostgreSQL (`ACCEPTED`), notify via ntfy (and signed webhook to submitting system), and write audit log.
Failure handling is in `.agents/skills/problem-statement/SKILLS.md` section 9.

## Decisions
- Modular monolith: simpler than microservices for this scope.
- Ports and Adapters: all 6 reused Docker components sit behind replaceable Java interfaces.
- Deny-by-default `AccessPolicy`: centralizes all collection/grant/`X-On-Behalf-Of` checks; system administrator manages the platform without document read access unless granted.
- Backend and frontend are independent projects sharing only the REST API.
