# Secure Document Submission System (SDSS)

Component-Based Software Engineering (CBSE) project — **central document library for a construction company** (**Revision 3**), integrating **six** reused open-source Docker components (**PostgreSQL**, **SeaweedFS**, **ClamAV**, **Apache Tika**, **Tesseract OCR**, and **ntfy**) plus optional transactional email (**Resend**) with two newly developed native applications (**Spring Boot** backend and **React + TypeScript + Vite** frontend).

## Repository Layout
- `.agents/` — Revision 3 requirements & sprint plan (`SKILLS.md`), architecture (`ARCHITECTURE.md`), auth/people onboarding spec (`AUTH.md`), and coding rules (`RULES.md`)
- `backend/` — Java 21 + Spring Boot + Maven (`application.properties`), runs natively on port `8080`
- `frontend/` — React + TypeScript + Vite + Tailwind CSS, runs natively on port `5173`
- `infra/` — Docker Compose setup for all 6 reused external components (`PostgreSQL`, `SeaweedFS`, `ClamAV`, `Apache Tika`, `Tesseract OCR`, `ntfy`)
- `docs/` — technical report, UML component diagram, integration test records (`T1`–`T13`), and evidence
- `CONTRIBUTING.md` — team Git branching model, Conventional Commits guide, and Pull Request review workflow

## Current Status
Revision 3 specifications and UML diagram are updated. Sprints 0–1 are being aligned with SeaweedFS (`8333`) and company-created People onboarding (departments + positions).
