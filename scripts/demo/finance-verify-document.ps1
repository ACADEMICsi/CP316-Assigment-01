param(
    [Parameter(Mandatory = $true)][string]$ApiKey,
    [Parameter(Mandatory = $true)][string]$Reference,
    [string]$BaseUrl = "http://localhost:8080",
    [string]$OutputDir = "",
    [string]$OnBehalfOf = ""
)

$ErrorActionPreference = "Stop"

$headers = @{
    "X-API-Key" = $ApiKey
}
if ($OnBehalfOf) {
    $headers["X-On-Behalf-Of"] = $OnBehalfOf
}

$encodedRef = [System.Uri]::EscapeDataString($Reference)
Write-Host "[Finance System] Searching for reference '$Reference'..." -ForegroundColor Cyan
$docs = Invoke-RestMethod -Method Get -Uri "$BaseUrl/api/v1/documents?externalReference=$encodedRef" -Headers $headers

if (-not $docs -or $docs.Count -eq 0) {
    Write-Host "[Finance System] No permitted documents found for reference '$Reference'." -ForegroundColor Yellow
    exit 0
}

$doc = $docs[0]
Write-Host "[Finance System] Found $($doc.referenceCode) ($($doc.originalFileName)) in $($doc.collectionName) [status=$($doc.status)]" -ForegroundColor Green

$textPayload = Invoke-RestMethod -Method Get -Uri "$BaseUrl/api/v1/documents/$($doc.id)/text" -Headers $headers
Write-Host "[Finance System] Extraction method: $($textPayload.extractionMethod), chars: $($textPayload.characterCount)"
if ($textPayload.extractedText) {
    $preview = $textPayload.extractedText.Substring(0, [Math]::Min(240, $textPayload.extractedText.Length))
    Write-Host "[Finance System] Text preview: $preview"
}

if ($OutputDir) {
    New-Item -ItemType Directory -Force -Path $OutputDir | Out-Null
    $outFile = Join-Path $OutputDir $doc.originalFileName
    Invoke-WebRequest -Method Get -Uri "$BaseUrl/api/v1/documents/$($doc.id)/file" -Headers $headers -OutFile $outFile
    Write-Host "[Finance System] Downloaded verified file to $outFile" -ForegroundColor Green
}
