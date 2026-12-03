# Task: build stage 1, authentication

## Read first
AGENTS.md, .agents/SKILLS.md, ARCHITECTURE.md, RULES.md, AUTH.md,
then every SKILL.md under .agents/skills/ (unslop, Airbnb design, and others).
List the skills you found. If one is missing, tell me; do not guess its content.

## Design direction
- Priority when guidance conflicts: security and accessibility, AUTH.md, Airbnb design skill, Lasernet inspiration. Apply the unslop skill to code and text as it describes.
- Inspiration: https://www.lasernetgroup.com/ landing page. View it if you can; if not, say so.
- Borrow the ideas only: clear header, strong short hero headline with a product visual, role cards, alternating feature sections, generous space, structured footer.
- Do not copy its logo, text, images, code or brand. Do not invent customers, testimonials, statistics or certifications.

## Landing page sections
Header (Log in, Request access), hero, role cards (Staff, Administrator, External systems), how it works (Submit, Scan, Extract, Notify), alternating feature blocks, final call to action, footer.

## Login and registration UI
- Split layout on desktop (form and short product panel), single column on phones.
- Visible labels, inline errors, show/hide password, loading state, disabled double submit.
- Request access: name, email, department, reason. Set password: password, confirm, plain-language rules.
- Keyboard friendly, visible focus, good contrast. No fake social login buttons.

## Stack
Backend: Java 21, Spring Boot, Spring Security, PostgreSQL, Flyway.
Frontend: React, JavaScript, Vite, Tailwind CSS.

## How to work
1. Show a short plan and wait for my approval.
2. Add infra/docker-compose.yml for PostgreSQL only.
3. Backend auth with tests.
4. Landing page.
5. Auth screens and admin approval screens.
6. Run tests and builds; check desktop and phone widths.
7. Report what works, what was not tested, and how to run it.
Do not start document upload features.
