param(
    [Parameter(Mandatory = $true)][string]$ApiKey,
    [Parameter(Mandatory = $true)][string]$FilePath,
    [Parameter(Mandatory = $true)][string]$DealNumber,
    [string]$Title = "Signed Client Contract",
    [string]$BaseUrl = "http://localhost:8080",
    [string]$OnBehalfOf = ""
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path $FilePath)) {
    throw "File not found: $FilePath"
}

$curlArgs = @(
    "-s", "-S", "-w", "`nHTTP_STATUS:%{http_code}`n",
    "-X", "POST", "$BaseUrl/api/v1/documents",
    "-H", "X-API-Key: $ApiKey",
    "-F", "file=@$FilePath",
    "-F", "collectionCode=CLIENT_CONTRACTS",
    "-F", "title=$Title",
    "-F", "documentType=CONTRACT",
    "-F", "externalReference=$DealNumber"
)

if ($OnBehalfOf) {
    $curlArgs += @("-H", "X-On-Behalf-Of: $OnBehalfOf")
}

Write-Host "[Marketing System] Uploading $FilePath for deal $DealNumber..." -ForegroundColor Cyan
& curl.exe @curlArgs
