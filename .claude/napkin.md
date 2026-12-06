# Napkin Runbook

## Execution & Validation
1. **[2026-12-06] Keep sprint work on the user-requested feature branch.**
   Do instead: branch from latest `main`, preserve existing local edits, and stage only scoped files.
2. **[2026-12-06] Keep tests independent from external services.**
   Do instead: mock ports (`VirusScanner`, `TextExtractor`, `OcrExtractor`, `NotificationPublisher`, `WebhookDispatcher`, `ComponentHealthProbe`) in integration tests and use local HTTP servers for adapter checks.
3. **[2026-12-06] Never leak integration adapters into core domain services.**
   Do instead: depend on port interfaces (e.g., `WebhookSecretCipher`, `ComponentHealthProbe`) in domain packages and implement them under `com.sdss.integration.*`.

## Security
1. **[2026-12-06] Do not expose document content or secrets in notifications.**
   Do instead: publish only safe metadata and redact webhook URLs in delivery history.
2. **[2026-12-06] Keep public `/api/v1/health` minimal.**
   Do instead: expose detailed 6-component probes and retry queue counts only behind Admin-authenticated `/api/v1/health/components`.
