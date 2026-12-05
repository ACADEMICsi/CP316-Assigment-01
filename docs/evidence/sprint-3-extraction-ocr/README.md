# Sprint 3 Extraction & OCR Evidence

Capture these screenshots after Docker services are running and save them in this directory:

1. `t1-clean-pdf-tika-searchable.png` — Upload a text-based PDF, show `ACCEPTED` with extraction method `TIKA`, then search for a phrase from its text.
2. `t6-scanned-pdf-tesseract.png` — Upload a scanned PDF and show `TESSERACT_OCR` with recognized text in the details page.
3. `t6-image-tesseract.png` — Upload a PNG/JPG invoice and show its OCR text and method.
4. `t4-tika-down-pending.png` — Stop Tika, upload a clean DOCX/TXT; it remains `ACCEPTED` with extraction method `PENDING`.
5. `t7-tesseract-down-pending.png` — Stop Tesseract, upload a clean image or scanned PDF; it remains `ACCEPTED` with extraction method `PENDING`.
6. `extraction-retry-success.png` — Restore the extractor and use **Retry text extraction** from the accepted document’s detail page.

The backend automated tests cover extraction routing and fallback with mocked ports. Do not use those test results as screenshots or as proof that the Docker services were exercised live.
