# Agent rules

## General
- Follow SKILLS.md and ARCHITECTURE.md. Ask before changing the design or adding a component.
- Do one small task at a time. Keep code simple and readable.
- Never claim something works without running it. Report failures honestly.
- Never invent versions, licenses, test results or evidence.

## Backend (Java 21, Spring Boot, Maven, `application.properties`, runs natively)
- Flow: controller -> service -> repository or port.
- Business modules use port interfaces, never adapter classes.
- Use Maven (`pom.xml`) and `application.properties` (not YAML).
- Use DTOs in the API and validate all input.
- Handle errors in one global handler.
- Set timeouts on every external call.
- Use database migrations; do not edit applied ones.

## Frontend (React, TypeScript, Vite, runs natively)
- Use function components, hooks, and strict TypeScript types.
- Keep API calls in `src/api`.
- Show loading and error states.
- The frontend talks only to the backend.

## Security
- No secrets in Git. Use environment variables and keep `.env.example` updated.
- Never accept an unscanned file. Never trust file names from users.
- Enforce deny-by-default collection permissions in one backend `AccessPolicy` service; unauthorized document IDs must return `404`.
- System administrators manage the platform but cannot read documents without an explicit grant.

## Testing and Git
- Add tests for new behaviour and cover `T1`–`T13` in `SKILLS.md`.
- Follow the sprint feature-branch, PR review, and Conventional Commits workflow in `CONTRIBUTING.md`.
- Never push sprint feature code directly to `main`; merge only via reviewed Pull Requests after testing.
- Update the docs when behaviour changes.

## Done means
Code builds, tests pass, errors are handled, docs are updated.
