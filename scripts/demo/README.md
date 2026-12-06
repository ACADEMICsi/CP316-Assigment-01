# SDSS External System Demo Scripts (Revision 3 Section 1 & Section 10)

Small PowerShell scripts acting as the company's external **Marketing**, **Procurement**, and **Finance** systems for the live demo (`UC-A`, `UC-C`, `UC-D`, `T11`, `T12`).

## Prerequisites
1. Start the Docker Compose stack (`infra/docker-compose.yml`) and Spring Boot backend (`http://localhost:8080`).
2. Register and activate the Marketing, Procurement, and Finance systems in `/systems`, and copy their issued `sdss_live_...` API keys.

## Usage

### 1. Marketing System Uploads Signed Contract (`UC-A`)
```powershell
.\scripts\demo\marketing-upload-contract.ps1 `
  -ApiKey "sdss_live_MARKETING_KEY" `
  -FilePath ".\sample-contract.pdf" `
  -DealNumber "DEAL-2026-041"
```

### 2. Procurement System Attaches Stored Invoice to a Purchase Order (`UC-C`)
```powershell
.\scripts\demo\procurement-attach-invoice.ps1 `
  -ApiKey "sdss_live_PROCUREMENT_KEY" `
  -DocumentId "<INVOICE_UUID>" `
  -PurchaseOrderNumber "PO-2026-114"
```

### 3. Finance System Verifies by Reference, Reads Extracted Text, and Downloads (`UC-D`, `T11`, `T12`)
```powershell
.\scripts\demo\finance-verify-document.ps1 `
  -ApiKey "sdss_live_FINANCE_KEY" `
  -Reference "DEAL-2026-041" `
  -OutputDir ".\downloads"
```
Optionally add `-OnBehalfOf "hr.officer@company.local"` to demonstrate `T12` (`404` / empty overlap when acting on behalf of a user without access).
