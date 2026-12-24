# Desde la raíz. Compilar antes la API con la configuración AnticipoLocal.
param([string] $Postgres = 'C:/Program Files/PostgreSQL/17/bin', [switch] $Navegador, [switch] $SoloCierre, [switch] $BajoPedido)
$ErrorActionPreference = 'Stop'
$cluster = Join-Path (Get-Location) ('node_modules/.cache/cxp-pg-' + [guid]::NewGuid().ToString('N'))
$api = $null
$iniciado = $false
if (Get-NetTCPConnection -State Listen -LocalPort 55565,55647 -ErrorAction SilentlyContinue) {
  throw 'Los puertos de la prueba están ocupados.'
}
try {
  & "$Postgres/initdb.exe" -D $cluster --username=postgres --auth=trust --locale=C --encoding=UTF8 | Out-Null
  if ($LASTEXITCODE) { throw 'No se creó PostgreSQL desechable.' }
  & "$Postgres/pg_ctl.exe" -D $cluster -l (Join-Path $cluster 'postgres.log') -o '-h 127.0.0.1 -p 55565' -w start
  if ($LASTEXITCODE) { throw 'No inició PostgreSQL desechable.' }
  $iniciado = $true
  & "$Postgres/createdb.exe" -h 127.0.0.1 -p 55565 -U postgres cxc_cxp_test
  if ($LASTEXITCODE) { throw 'No se creó la base desechable.' }
  $env:COMPRAS_PRUEBAS_PSQL = "$Postgres/psql.exe"
  $env:COMPRAS_PRUEBAS_DB = 'postgresql://postgres@127.0.0.1:55565/cxc_cxp_test?sslmode=disable'
  $destino = & $env:COMPRAS_PRUEBAS_PSQL $env:COMPRAS_PRUEBAS_DB -X -qAt -v ON_ERROR_STOP=1 -c "SELECT host(inet_server_addr()) || '|' || current_database();"
  if ($LASTEXITCODE -or $destino -ne '127.0.0.1|cxc_cxp_test') { throw 'Destino inesperado.' }
  $env:ConnectionStrings__DefaultConnection = 'Host=127.0.0.1;Port=55565;Database=cxc_cxp_test;Username=postgres;SSL Mode=Disable;Timeout=5'
  $env:DOTNET_ENVIRONMENT = $env:ASPNETCORE_ENVIRONMENT = 'Production'
  $env:Inicio__EjecutarMantenimiento = 'false'
  $env:Smtp__Host = '127.0.0.1'
  $env:Smtp__Port = '1'
  $env:Jwt__Secret = [Convert]::ToHexString([System.Security.Cryptography.RandomNumberGenerator]::GetBytes(64))
  $env:Jwt__Issuer = $env:Jwt__Audience = 'compras-api-local'
  $env:COMPRAS_PRUEBAS_JWT = $env:Jwt__Secret
  $env:COMPRAS_PRUEBAS_API = 'http://127.0.0.1:55647'
  $env:CXP_PRUEBAS_NAVEGADOR = if ($Navegador) { '1' } else { '0' }
  $ef = @('--no-build', '--configuration', 'AnticipoLocal', '--project', 'Backend/TributoSV.Infrastructure', '--startup-project', 'Backend/TributoSV.Api')
  dotnet ef database update 20261215164756_ClasificarLineasDeCompra @ef
  if ($LASTEXITCODE) { throw 'Falló preparar el esquema anterior.' }
  & $env:COMPRAS_PRUEBAS_PSQL $env:COMPRAS_PRUEBAS_DB -X -v ON_ERROR_STOP=1 -f Backend/TributoSV.Tests/ComprasHistoricoSintetico.sql
  if ($LASTEXITCODE) { throw 'Falló preparar el histórico sintético.' }
  dotnet ef database update 20261224073119_RegistrarObligacionesCompras @ef
  if ($LASTEXITCODE) { throw 'Falló la migración de la base descartable.' }
  dotnet ef database update 20261224082423_VincularRecepcionesBajoPedido @ef
  if ($LASTEXITCODE) { throw 'Falló la migración de recepción bajo pedido.' }
  @'
UPDATE empresas SET cartera_habilitada = true;
INSERT INTO "AspNetUsers" (id, email, email_confirmed, phone_number_confirmed, two_factor_enabled, lockout_enabled, access_failed_count)
VALUES ('compras-revisor','compras-revisor@example.test',true,false,false,false,0);
INSERT INTO pertenencias_empresa (usuario_id,empresa_id,solo_revision_presupuestos,puede_decidir_presupuestos)
SELECT 'compras-revisor',empresa_id,true,true FROM pertenencias_empresa WHERE usuario_id='compras-a';
INSERT INTO compras (empresa_id, proveedor_id, codigo_generacion, tipo, version, ambiente, numero_control, fecha_emision,
                     moneda,total,identificador_emisor,nrc_emisor,confirmado_por,confirmado_en_utc,receptor_confirmado_expresamente)
SELECT empresa_id,proveedor_id,gen_random_uuid(),tipo,version,'01','DTE-01-M001P001-000000000987655',
       fecha_emision,moneda,total,identificador_emisor,nrc_emisor,confirmado_por,confirmado_en_utc,true
FROM compras WHERE numero_control = 'DTE-01-M001P001-000000000987654';
'@ | & $env:COMPRAS_PRUEBAS_PSQL $env:COMPRAS_PRUEBAS_DB -X -v ON_ERROR_STOP=1 -q
  if ($LASTEXITCODE) { throw 'Falló preparar los permisos sintéticos.' }
  $dll = 'Backend/TributoSV.Api/bin/AnticipoLocal/net10.0/TributoSV.Api.dll'
  $api = Start-Process dotnet -ArgumentList @($dll,'--urls',$env:COMPRAS_PRUEBAS_API) -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $cluster 'api.out') -RedirectStandardError (Join-Path $cluster 'api.err')
  for ($i = 0; $i -lt 25; $i++) {
    try { if ((Invoke-RestMethod "$env:COMPRAS_PRUEBAS_API/health" -TimeoutSec 1).status -eq 'ok') { break } } catch { Start-Sleep -Milliseconds 250 }
    if ($api.HasExited) { throw "La API local terminó. Consulta $cluster." }
  }
  if ($BajoPedido) { node Backend/TributoSV.Tests/AbastecimientoLocal.mjs }
  elseif ($SoloCierre) { node Backend/TributoSV.Tests/CuentasPorPagarCierre.local.mjs }
  else { node Backend/TributoSV.Tests/ComprasApi.local.mjs }
  if ($LASTEXITCODE) { throw "Falló la prueba local. Consulta $cluster." }
} finally {
  if ($api -and !$api.HasExited) { Stop-Process -Id $api.Id }
  if ($iniciado) { & "$Postgres/pg_ctl.exe" -D $cluster -m fast -w stop }
}
