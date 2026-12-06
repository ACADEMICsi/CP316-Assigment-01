# Sprint 3 Evidence — Intake, SeaweedFS & ClamAV Quarantine

Live verification proofs collected against the Docker Compose stack (`sdss-postgres`, `sdss-seaweedfs`, `sdss-clamav`, `sdss-tika`, `sdss-tesseract`) on 6 December 2026.

| Test ID | Scenario | Expected | Verified Artifacts |
|---|---|---|---|
| **T1** | Clean PDF upload (`majuto.pdf`) | Promoted to SeaweedFS `clean` bucket under `PROJECT_SITE_DOCS/2026/12/<uuid>.pdf`, `ACCEPTED`, `CLEAN`, `TIKA` extracted, removed from `quarantine` | `T1-clean-bucket.xml`, `T1-quarantine-bucket.xml`, `T1-database-result.txt` |
| **T2** | EICAR malware file (`T2-eicar-test.txt`) | `REJECTED`, `INFECTED`, `stored_path = NULL`, deleted from `quarantine` and absent from `clean` | `T2-quarantine-bucket.xml`, `T2-clean-bucket.xml`, `T2-database-result.txt` |
| **T3** | ClamAV stopped, then recovered & rescanned (`T3-scanner-unavailable.txt`) | Held as `PENDING_SCAN` in `quarantine` (download blocked), promoted to `clean/PROJECT_SITE_DOCS/2026/12/<uuid>.txt` (`ACCEPTED`) after ClamAV recovery and rescan | `T3-before-rescan-quarantine.xml`, `T3-before-rescan-database.txt`, `T3-clamav-recovery.txt`, `T3-after-rescan-quarantine.xml`, `T3-after-rescan-clean.xml`, `T3-after-rescan-database.txt` |
| **T8** | SeaweedFS stopped (`sdss-seaweedfs` Exited), then recovered | Upload rejected with HTTP `503 Service Unavailable`; DB row count unchanged (`3` before and `3` after — nothing accepted) | `T8-storage-stopped.txt`, `T8-before-upload-count.txt`, `T8-after-upload-count.txt`, `T8-storage-recovery.xml` |
