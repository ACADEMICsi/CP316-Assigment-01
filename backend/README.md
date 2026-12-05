# SDSS Backend — Document Processing Service

Java 21, Spring Boot 3.4.5, Maven (`pom.xml`), Flyway, and `application.properties`. Runs natively on port `8080`.

## Package Layout (`com.sdss`)
- `common/` — Security (`SecurityConfig`, `JwtService`, `JwtAuthenticationFilter`, `JwtPrincipal`), `GlobalExceptionHandler`, `OpenApiConfig`, `HealthController`
- `user/` — Company-created onboarding, departments & positions, `AccountToken`, `RefreshToken`, `AuthController`, `UserController`, `AdminBootstrapRunner`
- `document/` — upload validation, quarantine lifecycle, `VirusScanner`, `FileStorage`, `TextExtractor`, and `OcrExtractor` ports, `DocumentService`, `DocumentController`
- `integration/` — `clamav/ClamAvAdapter` (TCP `3310` `zINSTREAM\0`), `storage/LocalFileStorageAdapter` (`quarantine/` -> `uploads/`), `tika/TikaAdapter` (`PUT :9998/tika`), `tesseract/TesseractOcrAdapter` (`POST :8884/tesseract`, PDF page rendering), `resend/ResendEmailAdapter`
- `audit/` — Immutable `AuditLog` persistence via `AuditService`

## Flyway Migrations (`src/main/resources/db/migration/`)
- `V1__init_auth.sql` — `users`, `account_tokens`, `refresh_tokens`, `audit_logs`
- `V2__departments_and_positions.sql` — 7 construction company departments and `position` column
- `V3__create_documents_table.sql` — `documents` table (`id`, `reference_code`, `owner_user_id`, `api_client_id`, `original_file_name`, `stored_path`, `mime_type`, `size_bytes`, `status`, `scan_status`, `scan_details`, `extraction_method`, `extracted_text`, `created_at`, `updated_at`)

## Testing
```powershell
$env:JAVA_HOME = "C:\Program Files\Java\jdk-21"
cd backend
mvn.cmd test -B
```
Includes `AuthIntegrationTest`, `DocumentQuarantineIntegrationTest` (clean uploads, `T2` rejection, `T3` quarantine hold/rescan, 400/413 validation, ownership isolation, Tika text search, image OCR, PDF OCR fallback, extraction outage and retry), `ClamAvAdapterTest`, `HealthControllerTest`, and `ResendEmailAdapterTest`.
