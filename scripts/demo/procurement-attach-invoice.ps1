param(
    [Parameter(Mandatory = $true)][string]$ApiKey,
    [Parameter(Mandatory = $true)][string]$DocumentId,
    [Parameter(Mandatory = $true)][string]$PurchaseOrderNumber,
    [string]$SystemName = "Procurement System",
    [string]$Note = "Attached supplier invoice to purchase order without duplicate copy",
    [string]$BaseUrl = "http://localhost:8080",
    [string]$OnBehalfOf = ""
)

$ErrorActionPreference = "Stop"

$headers = @{
    "X-API-Key"    = $ApiKey
    "Content-Type" = "application/json"
}
if ($OnBehalfOf) {
    $headers["X-On-Behalf-Of"] = $OnBehalfOf
}

$body = @{
    systemName   = $SystemName
    recordNumber = $PurchaseOrderNumber
    note         = $Note
} | ConvertTo-Json

Write-Host "[Procurement System] Linking document $DocumentId to $PurchaseOrderNumber..." -ForegroundColor Cyan
$response = Invoke-RestMethod -Method Post -Uri "$BaseUrl/api/v1/documents/$DocumentId/links" -Headers $headers -Body $body
$response | ConvertTo-Json -Depth 5
