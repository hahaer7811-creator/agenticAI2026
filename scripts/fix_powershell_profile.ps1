<#
Fix PowerShell profile and execution policy helper.

Usage:
- From PowerShell (no admin):
  powershell -ExecutionPolicy Bypass -File .\scripts\fix_powershell_profile.ps1
- Or open PowerShell as Administrator and run the same command if you prefer system-wide changes.

This script will:
- Ensure the profile file exists at the common location used by Windows PowerShell
- Unblock the profile file (if it was downloaded and blocked)
- Set `RemoteSigned` execution policy for the CurrentUser scope
- Reload the profile into the current session

Security: only run this script if you trust local profile contents.
#>

$profilePath = "$env:USERPROFILE\Documents\WindowsPowerShell\Microsoft.PowerShell_profile.ps1"
Write-Host "Profile path: $profilePath"

if (-not (Test-Path -Path (Split-Path -Parent $profilePath))) {
    Write-Host "Creating folder for profile..."
    New-Item -ItemType Directory -Path (Split-Path -Parent $profilePath) -Force | Out-Null
}

if (Test-Path $profilePath) {
    Write-Host "Unblocking profile file (if blocked)..."
    try {
        Unblock-File -Path $profilePath -ErrorAction Stop
        Write-Host "Unblock-File completed."
    } catch {
        Write-Host "Unblock-File failed or not necessary: $_"
    }
} else {
    Write-Host "Profile file not found — creating an empty profile file..."
    New-Item -ItemType File -Path $profilePath -Force | Out-Null
}

Write-Host "Setting ExecutionPolicy 'RemoteSigned' for CurrentUser..."
try {
    Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser -Force -ErrorAction Stop
    Write-Host "ExecutionPolicy set to RemoteSigned for CurrentUser."
} catch {
    Write-Host "Failed to set ExecutionPolicy for CurrentUser: $_"
}

Write-Host "Attempting to reload profile into this session..."
try {
    . $profilePath
    Write-Host "Profile reloaded."
} catch {
    Write-Host "Reload failed: $_"
}

Write-Host "Done. If you still see the security error, try restarting PowerShell or run as Administrator and retry."
