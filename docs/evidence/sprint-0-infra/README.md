# Sprint 0 Evidence Index — Reused Components Installation & Verification

Evidence for **Assignment 1 — Task 2 & Task 4(i)** (sources, licenses, pinned Docker pulls, container startup, and standalone smoke tests):

| File | Description |
|---|---|
| `Screeenshots for Componets sources and liceseses and languages.docx` | Official GitHub repository, license, language, and release screenshots |
| `01-pull-postgres.png` | `docker pull postgres:17-alpine` + `postgres --version` (`PostgreSQL 17.12`) |
| `02-pull-clamav.png` | `docker pull clamav/clamav:1.5.5` + `clamd --version` (`ClamAV 1.5.5/28196`) |
| `03-pull-tika.png` | `docker pull apache/tika:3.4.0.0` (standard image without bundled OCR) |
| `04-pull-tesseract.png` | `docker pull hertzg/tesseract-server:latest`, pinned `RepoDigest`, `tesseract --version` (`5.5.1`) |
| `05-pull-ntfy.png` | `docker pull binwiederhier/ntfy:v2.38.3` + `ntfy --version` (`2.38.3`) |
| `06-all-pulled-images.png` | `docker images` summary showing all 5 reused images |
| `07-docker-compose-ps.png` | `docker compose up -d` & `docker compose ps` showing all 5 containers running |
| `08-smoke-postgres.png` | PostgreSQL `SELECT version(), current_database(), current_user;` verified |
| `09-smoke-clamav.png` | ClamAV TCP `PING` → `PONG` and EICAR stream detection (`Eicar-Test-Signature FOUND`) |
| `10-a-smoke-tika.png` / `10-b-smoke-tika.png` / `10-c-smoke-tika.png` | Apache Tika `3.4.0` version check, digital file extraction (`README.md`), and empty `<body/>` on PNG image (justifying OCR fallback) |
| `11-smoke-tesseract.png` | Tesseract Server health `200 OK` + OCR extraction on `01-pull-postgres.png` (`exit.code = 0`) |
| `12-a-smoke-ntfy.png` / `12-b-smoke-ntfy.png` | ntfy `/v1/health` (`healthy: true`), `POST /sdss-demo`, and live message delivery |
| `13-pull-seaweedfs.png` | `docker pull chrislusf/seaweedfs:latest`, pinned `RepoDigest`, `version` (`SeaweedFS 4.56`, Go `1.27.4`) |
| `14-smoke-seaweedfs.png` | SeaweedFS S3/HTTP `:8333` creating `quarantine` and `clean` buckets, object `PUT`/`GET`/`DELETE`, and 6-container `docker compose ps` |
