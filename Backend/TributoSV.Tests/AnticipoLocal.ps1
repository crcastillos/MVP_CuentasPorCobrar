# Ejecutar desde la raíz del repositorio después de npm run build y de compilar la API
# con la configuración AnticipoLocal. PostgreSQL 17 y Edge deben estar instalados.
param([string] $Postgres = 'C:/Program Files/PostgreSQL/17/bin', [switch] $SoloApi)
$ErrorActionPreference = 'Stop'
$cluster = Join-Path (Get-Location) ('node_modules/.cache/anticipo-pg-' + [guid]::NewGuid().ToString('N'))
if (Get-NetTCPConnection -State Listen -LocalPort 55563,55646 -ErrorAction SilentlyContinue) {
  throw 'Los puertos locales de la prueba están ocupados.'
}
$api = $null
$iniciado = $false
try {
  & "$Postgres/initdb.exe" -D $cluster --username=postgres --auth=trust --locale=C --encoding=UTF8 | Out-Null
  if ($LASTEXITCODE) { throw 'No se creó PostgreSQL desechable.' }
  & "$Postgres/pg_ctl.exe" -D $cluster -l (Join-Path $cluster 'postgres.log') -o '-h 127.0.0.1 -p 55563' -w start
  if ($LASTEXITCODE) { throw 'No inició PostgreSQL desechable.' }
  $iniciado = $true
  & "$Postgres/createdb.exe" -h 127.0.0.1 -p 55563 -U postgres cxc_anticipo_test
  if ($LASTEXITCODE) { throw 'No se creó la base desechable.' }
  $env:ANTICIPO_PSQL = "$Postgres/psql.exe"
  $env:ANTICIPO_DATABASE = 'postgresql://postgres@127.0.0.1:55563/cxc_anticipo_test?sslmode=disable'
  $servidor = & $env:ANTICIPO_PSQL $env:ANTICIPO_DATABASE -X -qAt -v ON_ERROR_STOP=1 -c "SELECT host(inet_server_addr()) || '|' || current_database();"
  if ($LASTEXITCODE -or $servidor -ne '127.0.0.1|cxc_anticipo_test') { throw 'Destino inesperado.' }
  $env:DOTNET_ENVIRONMENT = $env:ASPNETCORE_ENVIRONMENT = 'Production'
  $env:Inicio__EjecutarMantenimiento = 'false'
  $env:Jwt__Secret = [Convert]::ToHexString([System.Security.Cryptography.RandomNumberGenerator]::GetBytes(64))
  $env:Jwt__Issuer = $env:Jwt__Audience = 'erp-anticipo-local'
  $env:Smtp__Host = '127.0.0.1'
  $env:Smtp__Port = '1'
  $env:ConnectionStrings__DefaultConnection = 'Host=127.0.0.1;Port=55563;Database=cxc_anticipo_test;Username=postgres;SSL Mode=Disable;Timeout=5'
  dotnet ef database update 20261224065959_AuditarEdicionesAnticipoPresupuesto --no-build --project Backend/TributoSV.Infrastructure --startup-project Backend/TributoSV.Api --configuration AnticipoLocal
  if ($LASTEXITCODE) { throw 'Error al migrar la base desechable.' }
  $dll = 'Backend/TributoSV.Api/bin/AnticipoLocal/net10.0/TributoSV.Api.dll'
  $url = 'http://127.0.0.1:55646'
  $api = Start-Process dotnet -ArgumentList @($dll,'--urls',$url) -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $cluster 'api.out') -RedirectStandardError (Join-Path $cluster 'api.err')
  for ($i = 0; $i -lt 25; $i++) {
    try { if ((Invoke-RestMethod "$url/health" -TimeoutSec 1).status -eq 'ok') { break } } catch { Start-Sleep -Milliseconds 250 }
    if ($api.HasExited) { throw "La API local terminó. Consulta $cluster." }
  }
  $argumentos = @('Backend/TributoSV.Tests/AnticipoLocal.mjs')
  if ($SoloApi) { $argumentos += '--solo-api' }
  node @argumentos
  if ($LASTEXITCODE) { throw "Falló la prueba local. Consulta $cluster." }
} finally {
  if ($api -and !$api.HasExited) { Stop-Process -Id $api.Id }
  if ($iniciado) { & "$Postgres/pg_ctl.exe" -D $cluster -m fast -w stop }
}
