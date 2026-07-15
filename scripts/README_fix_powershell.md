# Fix PowerShell profile & execution policy

Files:
- `scripts/fix_powershell_profile.ps1` — helper script that unblocks the profile, sets `RemoteSigned` for `CurrentUser`, and attempts to reload the profile.

How to run (recommended, no admin required):
```powershell
cd "C:\Users\user\Desktop\agenticAI2026"
powershell -ExecutionPolicy Bypass -File .\scripts\fix_powershell_profile.ps1
```

If that doesn't work, open PowerShell as Administrator and run the same command.

After running:
- Restart any open PowerShell windows.
- Verify with:
```powershell
Get-ExecutionPolicy -List
```

Security note: `RemoteSigned` is a reasonable default for a single user. Do not lower policies beyond what you trust.
