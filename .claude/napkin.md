# Napkin Runbook

## Execution & Validation
1. **[2026-12-06] Keep sprint work on the user-requested feature branch.**
   Do instead: branch from latest `main`, preserve existing local edits, and stage only scoped files.
2. **[2026-12-06] Keep tests independent from external services.**
   Do instead: mock ports in integration tests and use local HTTP servers for adapter checks.

## Security
1. **[2026-12-06] Do not expose document content or secrets in notifications.**
   Do instead: publish only safe metadata and redact webhook URLs in delivery history.
