# Sprint 2 Scanning & Quarantine Evidence Checklist

Capture and store screenshots in this directory once Docker Desktop is running with `sdss-postgres` and `sdss-clamav`:

1. `t2-eicar-rejected.png` — Upload the EICAR test string (`eicar.txt`) on `/documents` -> status badge shows `REJECTED`, timeline shows ClamAV threat detection, and `quarantine/` + `uploads/` remain empty.
2. `t3-clamav-down-pending-scan.png` — Stop `sdss-clamav` (`docker stop sdss-clamav`), upload a file -> status shows `PENDING_SCAN`, file remains in `quarantine/`, and download is disabled (`409 Conflict`).
3. `t3-admin-rescan-accepted.png` — Start `sdss-clamav` (`docker start sdss-clamav`) and click **Rescan** in `/admin/security` or `/documents` -> file transitions to `ACCEPTED` and moves to `uploads/`.
4. `invalid-type-400.png` — Attempt uploading an unsupported `.exe` or `.sh` file -> `400 Bad Request` validation feedback.
5. `oversized-file-413.png` — Attempt uploading a file `> 10 MB` -> `413 Payload Too Large` validation feedback.
