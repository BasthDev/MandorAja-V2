# Build release APK dengan Sentry source map upload.
# SENTRY_AUTH_TOKEN diambil otomatis dari Sentry CLI (sudah login via `sentry auth login`).
$env:SENTRY_AUTH_TOKEN = & "$env:USERPROFILE\.local\bin\sentry.exe" auth token
if (-not $env:SENTRY_AUTH_TOKEN) {
  Write-Error "Sentry auth token kosong. Jalankan: sentry auth login"
  exit 1
}
Set-Location (Join-Path $PSScriptRoot "..\android")
.\gradlew.bat assembleRelease
