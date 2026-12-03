# Contributing & Git Workflow Guide

This repository follows a **feature-branch + Pull Request (PR) workflow** with **Conventional Commits** so the entire team practices clean, auditable version control throughout all sprints.

---

## 1. Branching Model

- **`main` is the single protected integration branch.**
  - `main` must always build and pass tests.
  - **Never commit or push sprint feature code directly to `main`** (only Sprint 0 initial spec/doc setup is committed to `main` by the project lead).
- **One branch per sprint / module task.**
  - Branch from the latest `main` before starting work.
  - Use lowercase kebab-case with a clear type prefix:

| Prefix | Use for | Example branch name |
|---|---|---|
| `feat/` | New sprint feature or module | `feat/sprint-1-auth-users` |
| `fix/` | Bug fix | `fix/clamav-timeout-handling` |
| `docs/` | Documentation, UML diagrams, report, evidence | `docs/sprint-0-infra-evidence` |
| `test/` | Integration or unit test additions | `test/t6-tesseract-ocr-fallback` |
| `chore/` | Tooling, Docker config, dependencies | `chore/sprint-0-docker-infra` |
| `refactor/` | Code cleanup without behaviour change | `refactor/document-service-ports` |

### Planned Sprint Branches (Revision 3)
- Sprint 0 (Setup — 6 Docker components & skeleton): `chore/sprint-0-infra-skeleton`
- Sprint 1 (People — login, users, departments, positions, setup link, disable): `feat/sprint-1-auth-users`
- Sprint 2 (Access & Systems — collections, grants, `AccessPolicy`, system registration, API keys, `X-On-Behalf-Of`): `feat/sprint-2-access-systems`
- Sprint 3 (Intake — web/API upload, SeaweedFS `quarantine`/`clean`, ClamAV): `feat/sprint-3-intake-storage-clamav`
- Sprint 4 (Library — Tika, Tesseract OCR, permission-filtered search, download, attach links): `feat/sprint-4-library-ocr-links`
- Sprint 5 (Notify — ntfy messages, HMAC-signed webhooks): `feat/sprint-5-notify-webhooks`
- Sprint 6 (Operate — audit log UI, 6-component health page, retries): `feat/sprint-6-operate-health-retries`
- Sprint 7 (Submit — feature freeze, ≤15-page report, evidence, demo rehearsal): `docs/sprint-7-final-report`

*(If two members work in parallel inside the same sprint, split into clear sub-branches off `main`, e.g., `feat/sprint-3-tika-adapter` and `feat/sprint-3-tesseract-adapter`, and merge each via PR.)*

---

## 2. Step-by-Step Team Workflow

### A. First-time setup (after cloning)
```bash
git clone https://github.com/ACADEMICsi/CP316-Assigment-01.git
cd CP316-Assigment-01
git checkout main
git pull origin main
```

### B. Starting a new sprint or task
Always sync `main` first, then create your branch:
```bash
git checkout main
git pull origin main
git checkout -b feat/sprint-1-auth-users
```

### C. Working, committing, and testing locally
1. Make small, focused commits (one logical change per commit).
2. Run local checks before pushing:
   - **Backend:** `mvn test`
   - **Frontend:** `npm run build` (and tests/lint if configured)
   - **Manual check:** Verify the sprint acceptance criteria end-to-end against Docker services and capture any required screenshots in `docs/evidence/`.
3. Keep your branch up to date if `main` moved while you worked:
   ```bash
   git fetch origin
   git rebase origin/main   # or: git merge origin/main
   ```

### D. Pushing and opening a Pull Request
```bash
git push -u origin feat/sprint-1-auth-users
```
Then open a **Pull Request** on GitHub targeting `main` with:
- **Title:** Same style as Conventional Commits (e.g., `feat(auth): implement JWT login, user API, and React login UI`)
- **Summary:** What changed and which Sprint / Requirement (`FR`/`NFR`) it completes
- **How it was tested:** Commands run (`mvn test`, `npm run build`, manual scenarios `T1`–`T13`) and screenshots attached if UI or infra changed
- **Checklist:**
  - [ ] Branch is up to date with `main`
  - [ ] Code compiles cleanly and all tests pass
  - [ ] No secrets (`.env`, API keys, passwords) or build artifacts (`target/`, `node_modules/`, `dist/`) committed
  - [ ] Docs/evidence updated if behaviour or setup changed

### E. Review & Merge (Project Lead)
1. The project lead reviews the PR using `.agents/rules/code_review.md` (logic, edge cases, architecture rules, security, tests).
2. If changes are requested, the author pushes fixes to the **same feature branch** (do not open a new PR).
3. Once approved and verified, the project lead merges the PR into `main` (prefer **Squash and merge** or **Merge commit** consistently) and deletes the remote feature branch.

### F. After your PR is merged (everyone syncs)
```bash
git checkout main
git pull origin main
git branch -d feat/sprint-1-auth-users
```

---

## 3. Commit Message Best Practices (Conventional Commits)

Format:
```text
<type>(<optional-scope>): <short imperative summary>

[optional body explaining WHY the change was made]
```

### Allowed Types
| Type | Meaning |
|---|---|
| `feat` | A new user-facing or API feature |
| `fix` | A bug fix |
| `docs` | Documentation, specs, README, UML diagrams, report, evidence |
| `test` | Adding or updating automated tests |
| `refactor` | Restructuring code with no behaviour change |
| `chore` | Build setup, Docker config, dependencies, maintenance |
| `style` | Formatting/whitespace only (no logic change) |

### Rules for Great Commit Messages
1. **Use the imperative mood** ("add", "fix", "update" — not "added", "fixing", "updates").
2. **Keep the subject line under 72 characters**, lowercase after the colon, and **no trailing period**.
3. **One logical change per commit** — do not bundle unrelated backend refactors with frontend styling in one commit.
4. **Use scopes** that match our modules: `auth`, `users`, `access`, `systems`, `documents`, `seaweedfs`, `clamav`, `tika`, `tesseract`, `ntfy`, `resend`, `webhooks`, `audit`, `health`, `ui`, `infra`, `docs`.
5. **Never commit secrets or temporary files** (`.env`, `uploads/`, `quarantine/`, `target/`, `node_modules/`).

### Good vs. Bad Examples
- **Good:**
  - `docs(specs): add Tesseract OCR component and sprint workflow`
  - `chore(infra): add docker-compose for PostgreSQL, ClamAV, Tika, Tesseract, and ntfy`
  - `feat(clamav): implement VirusScanner port and TCP INSTREAM adapter`
  - `feat(ui): add document upload dropzone with status badges`
  - `fix(tesseract): clean up temporary PNG files after PDF rasterization`
  - `test(documents): add T6 integration test for scanned PDF OCR fallback`
- **Bad (avoid these):**
  - `update`
  - `fixed stuff`
  - `final final v2`
  - `WIP` (squash/amend before opening a PR)

---

## 4. Recommended GitHub Repository Settings (Lead Setup)

To enforce this workflow on GitHub (**Settings → Branches → Branch protection rules** for `main`):
- Enable **Require a pull request before merging** (require at least 1 approval).
- Enable **Require conversation resolution before merging**.
- Enable **Automatically delete head branches** after PR merge (Settings → General → Pull Requests).
