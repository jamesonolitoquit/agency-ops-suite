# Operational launcher for the local LikhaOps server.
#
# Loads HUB Likha integration secrets from a file OUTSIDE OneDrive
# (default: C:\Users\<user>\.likhaops-secrets\hub-likha.env), sets them
# only in this process's environment, and starts the production build
# bound to 127.0.0.1. Secret values are never printed.
#
# Usage:
#   powershell -ExecutionPolicy Bypass -File scripts\start-likhaops.ps1
#   (optional) $env:LIKHAOPS_SECRETS_FILE to override the secrets path.
#
# See docs/security/LOCAL_SECRET_STORAGE.md.

$ErrorActionPreference = "Stop"

$secretsFile = $env:LIKHAOPS_SECRETS_FILE
if (-not $secretsFile) {
    $secretsFile = Join-Path $env:USERPROFILE ".likhaops-secrets\hub-likha.env"
}

if ($secretsFile -match "OneDrive") {
    Write-Error "Refusing to load secrets from a OneDrive-synced path: file may be uploaded off-device. Move it to $env:USERPROFILE\.likhaops-secrets\."
    exit 1
}

if (-not (Test-Path $secretsFile)) {
    Write-Error "Secrets file not found: $secretsFile  (see docs/security/LOCAL_SECRET_STORAGE.md for setup)"
    exit 1
}

if ($env:DEV_AUTH_BYPASS -eq "true") {
    Write-Error "DEV_AUTH_BYPASS is set. Operational LikhaOps runs must use real authentication. Unset it and retry."
    exit 1
}

$required = @(
    "HUB_LIKHA_INTERNAL_BASE_URL",
    "HUB_LIKHA_INTEGRATION_KEY_ID",
    "HUB_LIKHA_INTEGRATION_HMAC_SECRET"
)
$loaded = @()

Get-Content $secretsFile | ForEach-Object {
    $line = $_.Trim()
    if ($line -eq "" -or $line.StartsWith("#")) { return }
    $idx = $line.IndexOf("=")
    if ($idx -lt 1) { return }
    $name = $line.Substring(0, $idx).Trim()
    $value = $line.Substring($idx + 1).Trim()
    if ($value -ne "") {
        Set-Item -Path ("Env:" + $name) -Value $value
        $loaded += $name
    }
}

$missing = $required | Where-Object { $loaded -notcontains $_ }
if ($missing.Count -gt 0) {
    # Names only — never values.
    Write-Error ("Secrets file is missing: " + ($missing -join ", "))
    exit 1
}

Write-Host "Loaded integration configuration ($($loaded.Count) entries; values not shown)."
Write-Host "Starting LikhaOps on http://127.0.0.1:3000 (localhost only)..."

Set-Location (Join-Path $PSScriptRoot "..")
npm run start
