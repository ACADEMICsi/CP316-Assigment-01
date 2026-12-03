# Task: build Sprint 1, People & Authentication (Revision 3)

## Read first
`AGENTS.md`, `.agents/skills/problem-statement/SKILLS.md`, `.agents/ARCHITECTURE.md`, `.agents/rules/RULES.md`, `.agents/skills/auth/AUTH.md`, then every `SKILL.md` under `.agents/skills/`.

## Design direction
- Priority when guidance conflicts: security and accessibility, `AUTH.md`, Airbnb design skill, Lasernet inspiration. Apply `unslop` and `design-taste-frontend` guardrails (zero em-dashes, zero emojis, zero fake testimonials/stats/mockups).
- Scope: **Construction company central document library** (6 departments, 6 collections + Sandbox, SeaweedFS quarantine/clean buckets, ClamAV, Tika, Tesseract OCR, ntfy).

## Landing page sections
- Header (`Log in` — **no public "Request access"** button), hero with editorial visual, role breakdown (`Staff`, `Department heads & HR`, `System administrator`, `External systems`), how it works (`Submit`, `Scan`, `Extract`, `Notify`), alternating feature blocks (SeaweedFS quarantine + ClamAV; Tika + Tesseract OCR; attach by reference), final call to action (`Log in` + note that HR/Admin creates accounts), structured footer.

## Login & account setup UI
- Split layout on desktop (form + editorial panel), single column on phones.
- Visible labels, inline errors, show/hide password, loading state, disabled double submit.
- Screens: **Login**, **Forgot password**, **Set password** (15–64 char plain-language rules, spaces & paste allowed), **Overview**, and **HR/Admin People & Users** (create person with name, work email, department, position; update department/position; disable account; issue reset link).
- Keyboard friendly, visible focus, good contrast. No fake social login buttons.

## Stack
- Backend: Java 21, Spring Boot, Maven, `application.properties`, Spring Security, PostgreSQL, Flyway.
- Frontend: React, TypeScript, Vite, Tailwind CSS v4, `@phosphor-icons/react`.
- Infra: `infra/docker-compose.yml` with all 6 pinned reused Docker components (PostgreSQL, SeaweedFS, ClamAV, Tika, Tesseract, ntfy).

Do not start Sprint 3 document upload features in Sprint 1.
