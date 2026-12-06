# Sprint 5 notification evidence

Capture these live checks after Docker services and the backend are running:

| Evidence | Expected result | Status |
| --- | --- | --- |
| ntfy receives accepted, rejected, and pending-scan events at `http://localhost:8090/sdss-notifications` | Safe document summary only; no extracted text | Pending live run |
| Stop ntfy and upload/rescan a document | Document transition succeeds and history shows `FAILED` | Pending live run |
| System A uploads while System B has collection access too | Only System A receives a webhook | Pending live run |
| Verify webhook headers and body at the local receiver | HMAC-SHA256 validates; body has no `extractedText` | Pending live run |

Automated tests cover HMAC verification, safe payload fields, submitter-only dispatch, and failure isolation. Add screenshots and receiver output after live checks; do not mark these rows complete from automated tests alone.
