$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
& ./backend/db.ps1
Set-Location $PSScriptRoot
if(!(Get-NetTCPConnection -LocalPort 4178 -State Listen -ErrorAction SilentlyContinue)){Start-Process npm.cmd -ArgumentList 'start' -WorkingDirectory "$PSScriptRoot\backend" -WindowStyle Hidden}
if(!(Get-NetTCPConnection -LocalPort 5173 -State Listen -ErrorAction SilentlyContinue)){Start-Process npm.cmd -ArgumentList 'run dev -- --host 127.0.0.1 --strictPort' -WorkingDirectory "$PSScriptRoot\frontend" -WindowStyle Hidden}
