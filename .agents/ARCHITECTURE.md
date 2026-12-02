# System architecture

## Style
Component-based client-server system. The backend is a modular monolith using Ports and Adapters.

## Overview
```mermaid
flowchart TD
  UI[React Web UI] -->|REST + JWT| API[Spring Boot API]
  EXT[External systems] -->|REST + API key| API
  API --> BIZ[Business modules]
  BIZ --> PORTS[Ports]
  AD[Adapters] -.implement.-> PORTS
  AD --> C[ClamAV]
  AD --> T[Apache Tika]
  AD --> N[ntfy]
  AD --> F[Local file storage]
  AD -->|Webhook| EXT
  BIZ --> DB[(PostgreSQL)]
```

## Backend modules
| Module | Responsibility |
|---|---|
| document | Upload, status, search, processing; VirusScanner, TextExtractor, FileStorage ports |
| user | Login, users, API clients |
| notification | Notifications and retries; Notifier and WebhookSender ports |
| audit | Audit logs |
| integration | Adapters: clamav, tika, ntfy, webhook, storage |
| common | Security, errors, configuration, health |

Database access uses Spring Data repositories inside each module.

## Deployment
| Part | Runs | Port |
|---|---|---|
| Backend | Native | 8080 |
| Frontend | Native | 5173 |
| PostgreSQL | Docker | 5432 |
| ClamAV | Docker | 3310 |
| Apache Tika | Docker | 9998 |
| ntfy | Docker | 8090 |

## Processing flow
Validate, quarantine, scan, then reject, or extract text, store, notify and audit.
Failure handling is in SKILLS.md section 12.

## Decisions
- Modular monolith: simpler than microservices for this scope.
- Ports and Adapters: components can be replaced and tested.
- Backend and frontend are independent projects that share only the REST API.
