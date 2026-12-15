$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$bin='C:\Program Files\PostgreSQL\17\bin'
if (!(Test-Path data)) {
 if(Test-Path .env){throw 'Existing .env detected. Check configuration first.'}
 $pass=[guid]::NewGuid().ToString('N')
 "DATABASE_URL=postgresql://pondy:$pass@127.0.0.1:55439/postgres" | Set-Content .env -Encoding ascii
 $pass | Set-Content .env.init -Encoding ascii; try { & "$bin\initdb.exe" -D data -U pondy -A scram-sha-256 --pwfile=.env.init -E UTF8 --locale=C } finally { Remove-Item -LiteralPath .env.init }
 if($LASTEXITCODE){throw 'Database initialization failed'}
}
& "$bin\pg_ctl.exe" status -D data
if($LASTEXITCODE){ & "$bin\pg_ctl.exe" start -D data -l data/server.log -o "-p 55439 -h 127.0.0.1" -w }


