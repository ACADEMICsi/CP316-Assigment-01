# Sprint 6 operate evidence

Capture these live checks with all 6 Docker services and the backend/frontend running:

| Evidence | Expected result | Status |
| --- | --- | --- |
| Admin opens `/admin/audit` (`GET /api/v1/audit-logs`) and filters by action / actor | Filtered audit entries render cleanly; non-admin receives `403` | Pending live run |
| Admin opens `/admin/health` (`GET /api/v1/health/components`) with all 6 containers running | PostgreSQL, SeaweedFS, ClamAV, Tika, Tesseract, and ntfy all show `UP` with latency | Pending live run |
| Stop one component (e.g., `ntfy` or `clamav`) and refresh `/admin/health` | Overall status changes to `DEGRADED`, stopped component shows `DOWN` without crashing the API | Pending live run |
| Restart stopped component and click Retry on pending scan, pending extraction, or failed delivery | Queued item recovers (`ACCEPTED` / extracted / `SENT`) and logs retry audit entry | Pending live run |
| Open a digital PDF detail view and check the Processing Timeline | Stage 3 (`TIKA`) shows `Completed`, Stage 4 (`OCR`) shows `Skipped`, Stage 6 (`ntfy`) shows `Completed` | Pending live run |

Automated tests cover Admin RBAC on audit logs and health, 6-component health payloads, 3x webhook retry, single/batch retry recovery for scans/extractions/notifications, and full MockMvc `T13` submitter-only webhook dispatch. Add screenshots after live runs; do not mark these rows complete from automated tests alone.
