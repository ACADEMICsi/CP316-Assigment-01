# Integration & Compatibility Challenges Log (Assignment 1 — Task 4 iv)

Running log of real technical/integration challenges encountered while integrating the reused and newly developed components, and how each was resolved.

---

## Challenge 1: Silent Port `5432` Collision Between Native Windows PostgreSQL and Docker Desktop (Sprint 0)

- **Components involved:** Document Processing Service (Spring Boot / HikariCP / Flyway) and PostgreSQL `17.12` (`sdss-postgres` Docker container).
- **Symptom:** Running `docker exec -it sdss-postgres psql -U sdss -d sdss` succeeded inside the container, but starting Spring Boot on the host failed with `PSQLException: FATAL: password authentication failed for user "sdss"` (SQL State `28P01`) even though `DB_PASSWORD` matched `infra/.env`.
- **Root cause:** `netstat -ano | findstr :5432` and `Get-Process` revealed two processes bound to port `5432` simultaneously — a pre-installed native Windows `postgres` service (PID `8692`) and Docker Desktop (`com.docker.backend`, PID `8432`). Host connections to `localhost:5432` were routed to the native Windows PostgreSQL instance, which did not have the `sdss` user or database.
- **Resolution:** Parameterized the PostgreSQL host port mapping in `infra/docker-compose.yml` as `"${DB_PORT:-5432}:5432"` and exposed `DB_PORT` in `infra/.env.example` (matching `${DB_PORT:5432}` in `backend/src/main/resources/application.properties`). Developers without a local PostgreSQL service continue using `5432`, while machines with a native PostgreSQL service set `DB_PORT=5433` in their local `.env` and shell environment without altering container internals.

---

## Challenge 2: ClamAV Startup Time, Memory Footprint, and TCP `INSTREAM` Framing (Sprint 2)

- **Components involved:** `ClamAvAdapter` (`VirusScanner` port) and `clamav/clamav:1.5.5` (`sdss-clamav` container on TCP `3310`).
- **Observations & symptoms:**
  - `clamav/clamav:1.5.5` downloads/verifies signature databases (DB `28196`, ~1.2 GB RAM peak during `freshclam` + `clamd` initialization) and takes 60-120 seconds after container start before TCP `3310` accepts `PING` / `INSTREAM` commands.
  - Sending raw file bytes over TCP `3310` without `zINSTREAM\0` 4-byte big-endian chunk length headers or omitting the 4-byte `0x00000000` terminator causes `clamd` to hang waiting for the stream end until socket timeout.
- **Resolution:**
  - Implemented explicit 8 KB chunked framing (`zINSTREAM\0` + 4-byte big-endian length + chunk + `0x00000000`) with strict connect (`3000 ms`) and read (`10000 ms`) timeouts in `ClamAvAdapter`.
  - Implemented fail-safe quarantine in `DocumentService`: if ClamAV is still starting or stopped (`IOException` / timeout -> `ScanOutcome.UNAVAILABLE`), the file stays isolated in `quarantine/` with status `PENDING_SCAN` and downloads remain blocked (`409 Conflict`) until a healthy ClamAV rescan returns `CLEAN`.
  - Restricted `tsconfig.app.json` and `tsconfig.node.json` `typeRoots` to `./node_modules/@types` so TypeScript builds in `frontend/` do not fail picking up external `@types/node` directories outside the project root.

## Challenge 3: Text Extraction Fallback and OCR Temporary Files (Sprint 3)

- **Components involved:** `TikaAdapter` (REST `PUT /tika`), `TesseractOcrAdapter` (multipart `POST /tesseract`), and Apache PDFBox.
- **Failure behavior:** A clean file stays `ACCEPTED` if extraction is unavailable. The record reports `extraction_method = PENDING`; its owner can retry extraction from the document detail page after the services recover.
- **PDF fallback:** Tika text shorter than 20 trimmed characters, or a Tika request failure, triggers page-by-page PDF rendering at 150 DPI and Tesseract OCR. PNG/JPG files go straight to OCR; DOCX/TXT use Tika.
- **Timeouts and cleanup:** Tika uses a 3-second connection timeout and 15-second response timeout. Tesseract uses a 3-second connection timeout and 30-second response timeout per page. Source and rendered page temporary files are deleted in `finally` blocks.
- **Verification limit:** The automated tests mock the extractor and scanner ports to verify routing, fallback, accepted status, pending status, retry, and search. Live ClamAV/Tika/Tesseract container runs and their screenshots still require the Docker services listed in `infra/docker-compose.yml`.

## Challenge 4: Notification and Webhook Failure Isolation (Sprint 5)

- **Timeouts:** ntfy and webhook calls use five-second connect/read timeouts.
- **Failure behavior:** Delivery errors are isolated from document transitions, recorded as `FAILED`, and written to the audit log. Automatic retries are left for Sprint 6.
- **Secret handling:** Webhook signing secrets use AES-GCM at rest. Configure `WEBHOOK_ENCRYPTION_KEY`; dev/test profiles have a local fallback when it is blank.
- **Verification limit:** HMAC, safe payload, submitter-only routing, and outage behavior are covered by automated tests. Live ntfy and receiver screenshots still require Docker; see `docs/evidence/sprint-5-notify/README.md`.

## Challenge 5: Concurrent 6-Component Health Probes and Safe Recovery Retries (Sprint 6)

- **Components involved:** `LiveComponentHealthProbe` (`ComponentHealthProbe` port), `ComponentHealthService`, `NotificationService`, and all six reused Docker services (PostgreSQL, SeaweedFS, ClamAV, Apache Tika, Tesseract OCR, ntfy).
- **Risk:** Probing six heterogeneous components sequentially (JDBC, S3 HTTP, TCP `zPING\0`, REST HTTP) causes worst-case latency spikes (~15 seconds) when multiple containers are down, and exposing detailed internal endpoints on an unauthenticated `/api/v1/health` leaks host topology.
- **Resolution:**
  - Kept public `GET /api/v1/health` minimal (`status`, `service`, `timestamp`) and added Admin-only `GET /api/v1/health/components` that runs all six probes concurrently (`CompletableFuture`) with strict 2.5-second timeouts so the health check completes within ~2.5s even during partial outages.
  - Added automatic up-to-3x webhook retries with linear backoff in `NotificationService` plus Admin single and batch retry endpoints (`POST /api/v1/notifications/deliveries/{id}/retry`, `retry-failed`, `POST /api/v1/documents/retry-pending-scans`, `retry-pending-extractions`) so operators can recover queued items once services return.
  - Replaced direct adapter import (`WebhookSecretCrypto`) in `SystemOnboardingService` with the `WebhookSecretCipher` port interface to preserve strict Ports & Adapters boundaries.
