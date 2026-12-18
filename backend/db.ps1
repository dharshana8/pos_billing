$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$pgDir = Get-ChildItem 'C:\Program Files\PostgreSQL' -Directory -ErrorAction SilentlyContinue | Sort-Object { [int]($_.Name -replace '\D','') } -Descending | Select-Object -First 1
if (-not $pgDir) { throw 'PostgreSQL not found in C:\Program Files\PostgreSQL' }
$bin = Join-Path $pgDir.FullName 'bin'
$ver = $pgDir.Name
$dataDir = if ((Test-Path 'data\PG_VERSION') -and ((Get-Content 'data\PG_VERSION' -Raw).Trim() -eq $ver)) { 'data' } else { "data_$ver" }
if (!(Test-Path $dataDir)) {
 if (($dataDir -eq 'data') -and (Test-Path .env)) { throw 'Existing .env detected. Check configuration first.' }
 if (Test-Path .env) { Move-Item .env ".env.bak_$(Get-Date -Format yyyyMMddHHmmss)" -Force }
 $pass=[guid]::NewGuid().ToString('N')
 "DATABASE_URL=postgresql://pondy:$pass@127.0.0.1:55439/postgres" | Set-Content .env -Encoding ascii
 $pass | Set-Content .env.init -Encoding ascii; try { & "$bin\initdb.exe" -D $dataDir -U pondy -A scram-sha-256 --pwfile=.env.init -E UTF8 --locale=C } finally { Remove-Item -LiteralPath .env.init }
 if($LASTEXITCODE){throw 'Database initialization failed'}
}
& "$bin\pg_ctl.exe" status -D $dataDir
if($LASTEXITCODE){ & "$bin\pg_ctl.exe" start -D $dataDir -l "$dataDir/server.log" -o "-p 55439 -h 127.0.0.1" -w }



