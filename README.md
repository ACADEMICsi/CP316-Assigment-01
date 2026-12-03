# Secure Document Submission System (SDSS)

Component-Based Software Engineering (CBSE) project integrating five reused open-source components (**PostgreSQL**, **ClamAV**, **Apache Tika**, **Tesseract OCR**, and **ntfy**) with two newly developed applications (**Spring Boot** backend and **React + TypeScript + Vite** frontend).

## Repository Layout
- `.agents/` — requirements (`SKILLS.md`), architecture (`ARCHITECTURE.md`), and agent rules (`RULES.md`)
- `backend/` — Java 21 + Spring Boot + Maven (`application.properties`), runs natively on port `8080`
- `frontend/` — React + TypeScript + Vite, runs natively on port `5173`
- `infra/` — Docker Compose setup for reused external components (`PostgreSQL`, `ClamAV`, `Apache Tika`, `Tesseract OCR`, `ntfy`)
- `docs/` — technical report, UML component diagrams, integration test records, and installation/testing evidence
- `CONTRIBUTING.md` — team Git branching model, Conventional Commits guide, and Pull Request review workflow

## Current Status
Sprint 0 specifications and Git workflow are in place. Next step: manual Docker component setup and standalone verification.
