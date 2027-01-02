# Desde la raíz. Compilar antes la API con la configuración AnticipoLocal.
param([string] $Postgres = 'C:/Program Files/PostgreSQL/17/bin', [switch] $Navegador, [switch] $SoloCierre, [switch] $BajoPedido, [switch] $ListadoIngresos, [switch] $PagosProveedor, [switch] $Facturacion, [switch] $Devoluciones, [switch] $AnticipoCxC, [string] $ConfiguracionFacturacion = 'Debug')
$ErrorActionPreference = 'Stop'
$puertoPg = if ($AnticipoCxC) { 55567 } else { 55565 }
$puertoApi = if ($AnticipoCxC) { 55649 } else { 55647 }
$cluster = Join-Path (Get-Location) ('node_modules/.cache/cxp-pg-' + [guid]::NewGuid().ToString('N'))
$api = $null
$iniciado = $false
if (Get-NetTCPConnection -State Listen -LocalPort $puertoPg,$puertoApi -ErrorAction SilentlyContinue) {
  throw 'Los puertos de la prueba están ocupados.'
}
try {
  & "$Postgres/initdb.exe" -D $cluster --username=postgres --auth=trust --locale=C --encoding=UTF8 | Out-Null
  if ($LASTEXITCODE) { throw 'No se creó PostgreSQL desechable.' }
  & "$Postgres/pg_ctl.exe" -D $cluster -l (Join-Path $cluster 'postgres.log') -o "-h 127.0.0.1 -p $puertoPg" -w start
  if ($LASTEXITCODE) { throw 'No inició PostgreSQL desechable.' }
  $iniciado = $true
  & "$Postgres/createdb.exe" -h 127.0.0.1 -p $puertoPg -U postgres cxc_cxp_test
  if ($LASTEXITCODE) { throw 'No se creó la base desechable.' }
  $env:COMPRAS_PRUEBAS_PSQL = "$Postgres/psql.exe"
  $env:COMPRAS_PRUEBAS_DB = "postgresql://postgres@127.0.0.1:$puertoPg/cxc_cxp_test?sslmode=disable"
  $destino = & $env:COMPRAS_PRUEBAS_PSQL $env:COMPRAS_PRUEBAS_DB -X -qAt -v ON_ERROR_STOP=1 -c "SELECT host(inet_server_addr()) || '|' || current_database();"
  if ($LASTEXITCODE -or $destino -ne '127.0.0.1|cxc_cxp_test') { throw 'Destino inesperado.' }
  $env:ConnectionStrings__DefaultConnection = "Host=127.0.0.1;Port=$puertoPg;Database=cxc_cxp_test;Username=postgres;SSL Mode=Disable;Timeout=5"
  $env:DOTNET_ENVIRONMENT = $env:ASPNETCORE_ENVIRONMENT = 'Production'
  $env:Inicio__EjecutarMantenimiento = 'false'
  $env:Smtp__Host = '127.0.0.1'
  $env:Smtp__Port = '1'
  $env:Jwt__Secret = [Convert]::ToHexString([System.Security.Cryptography.RandomNumberGenerator]::GetBytes(64))
  $env:Jwt__Issuer = $env:Jwt__Audience = 'compras-api-local'
  $env:COMPRAS_PRUEBAS_JWT = $env:Jwt__Secret
  $env:COMPRAS_PRUEBAS_API = "http://127.0.0.1:$puertoApi"
  $env:ANTICIPO_CXC_PRUEBA = if ($AnticipoCxC) { '1' } else { '0' }
  $env:CXP_PRUEBAS_NAVEGADOR = if ($Navegador) { '1' } else { '0' }
  $env:DEVOLUCIONES_PRUEBA = if ($Devoluciones) { '1' } else { '0' }
  $ef = @('--no-build', '--configuration', $(if ($Facturacion) { $ConfiguracionFacturacion } else { 'AnticipoLocal' }), '--project', 'Backend/TributoSV.Infrastructure', '--startup-project', 'Backend/TributoSV.Api')
  dotnet ef database update 20261215164756_ClasificarLineasDeCompra @ef
  if ($LASTEXITCODE) { throw 'Falló preparar el esquema anterior.' }
  & $env:COMPRAS_PRUEBAS_PSQL $env:COMPRAS_PRUEBAS_DB -X -v ON_ERROR_STOP=1 -f Backend/TributoSV.Tests/ComprasHistoricoSintetico.sql
  if ($LASTEXITCODE) { throw 'Falló preparar el histórico sintético.' }
  if ($Facturacion) {
    dotnet ef database update 20261225012108_RegistrarFacturacionPresupuesto @ef
    if ($LASTEXITCODE) { throw 'Fallo la migracion de facturacion.' }
    @'
INSERT INTO "CAT014"(codigo,nombre,created_at,updated_at)
VALUES ('1','Metro',now(),now()),('100','Fuera de rango',now(),now()) ON CONFLICT DO NOTHING;
INSERT INTO productos (empresa_id,codigo,nombre,tipo_item_codigo,tipo_control_inventario)
SELECT id,'UNIDAD-CONFLICTO','Legado con dos unidades','1','LOTE' FROM empresas WHERE nit_normalizado='00000070000001';
INSERT INTO lineas_ingreso_inventario(empresa_id,ingreso_id,producto_id,bodega_id,estante_id,control,cantidad,costo_unitario,lote,caducidad,unidad)
SELECT l.empresa_id,l.ingreso_id,p.id,l.bodega_id,l.estante_id,'LOTE',1,1.00000001,'CONFLICTO-'||u.codigo,'2028-02-01',u.codigo
FROM lineas_ingreso_inventario l JOIN productos p ON p.empresa_id=l.empresa_id AND p.codigo='UNIDAD-CONFLICTO'
CROSS JOIN (VALUES ('1'),('59')) u(codigo) WHERE l.lote='LOTE HISTÓRICO';
INSERT INTO "CAT022"(codigo,nombre,created_at,updated_at) VALUES ('36','NIT',now(),now()) ON CONFLICT DO NOTHING;
INSERT INTO productos (empresa_id,codigo,nombre,tipo_item_codigo)
SELECT id,'UNIDAD-FISCAL-LEGADA','Fiscal previo','1' FROM empresas WHERE nit_normalizado='00000070000002';
INSERT INTO clientes (empresa_id,nombre,tipo_documento,numero_documento,identificacion_normalizada,activo,creado_por,actualizado_por,created_at,updated_at)
SELECT id,'Cliente corte unidades','36','00000000000093','00000000000093',true,'compras-b','compras-b',now(),now()
FROM empresas WHERE nit_normalizado='00000070000002';
INSERT INTO presupuestos (empresa_id,cliente_id,tipo,comentarios,subtotal,iva,clave_creacion,huella_creacion,revision,
 grupo_version,numero_version,estado,creado_por,creado_en,actualizado_por,actualizado_en)
SELECT empresa_id,id,'01','[]',10,1.3,gen_random_uuid(),data.huella,gen_random_uuid(),gen_random_uuid(),1,'aprobado',
 'compras-b',now(),'compras-b',now() FROM clientes CROSS JOIN (VALUES ('EMITIDO-LEGADO'),('PENDIENTE-LEGADO')) data(huella)
WHERE nombre='Cliente corte unidades';
INSERT INTO presupuesto_lineas (empresa_id,presupuesto_id,posicion,producto_id,codigo,nombre,tipo_item_codigo,
 cantidad,precio_unitario,comentario,subtotal,iva)
SELECT b.empresa_id,b.id,1,p.id,p.codigo,p.nombre,'1',1,10,'',10,1.3 FROM presupuestos b
JOIN productos p ON p.empresa_id=b.empresa_id AND p.codigo='UNIDAD-FISCAL-LEGADA'
WHERE b.huella_creacion IN ('EMITIDO-LEGADO','PENDIENTE-LEGADO');
INSERT INTO emisores (empresa_id,nit,nombre,created_at,updated_at)
SELECT id,nit_normalizado,'Emisor corte unidades',now(),now() FROM empresas WHERE nit_normalizado='00000070000002';
INSERT INTO receptores (empresa_id,nombre,created_at,updated_at)
SELECT id,'Receptor corte unidades',now(),now() FROM empresas WHERE nit_normalizado='00000070000002';
INSERT INTO documentos (usuario_id,empresa_id,tipo_dte,version,ambiente,numero_control,codigo_generacion,fecha_emision,
 emisor_id,receptor_id,monto_total_operacion,total_pagar,total_letras,json_original,hash_sha256,estado,created_at,updated_at,revision_financiera)
SELECT 'compras-b',b.empresa_id,'01',2,'01',
 CASE WHEN b.huella_creacion='EMITIDO-LEGADO' THEN 'DTE-01-M001P001-000000000000993' END,
 CASE WHEN b.huella_creacion='EMITIDO-LEGADO' THEN upper(gen_random_uuid()::text) END,
 '2026-12-24',e.id,r.id,11.3,11.3,b.huella_creacion,
 CASE WHEN b.huella_creacion='EMITIDO-LEGADO'
 THEN '{"cuerpoDocumento":[{"numItem":1,"codigo":"UNIDAD-FISCAL-LEGADA","tipoItem":1,"uniMedida":1}],"evidencia":"emitido"}'::jsonb END,
 CASE WHEN b.huella_creacion='EMITIDO-LEGADO' THEN repeat('a',64) END,
 CASE WHEN b.huella_creacion='EMITIDO-LEGADO' THEN 'Validado' ELSE 'PendienteFiscal' END,now(),now(),0
FROM presupuestos b JOIN emisores e ON e.empresa_id=b.empresa_id AND e.nombre='Emisor corte unidades'
JOIN receptores r ON r.empresa_id=b.empresa_id AND r.nombre='Receptor corte unidades'
WHERE b.huella_creacion IN ('EMITIDO-LEGADO','PENDIENTE-LEGADO');
INSERT INTO ventas_presupuesto (empresa_id,presupuesto_id,grupo_version,fecha_descargo,documento_id,clave,huella,
 contenido_pendiente,clave_fiscal,huella_fiscal,registrado_fiscal_por,registrado_fiscal_en_utc)
SELECT b.empresa_id,b.id,b.grupo_version,'2026-12-24',d.id,gen_random_uuid(),repeat('b',64),
 CASE WHEN d.estado='PendienteFiscal'
 THEN '{"cuerpoDocumento":[{"numItem":1,"codigo":"UNIDAD-FISCAL-LEGADA","tipoItem":1,"uniMedida":1}],"evidencia":"pendiente"}'::jsonb END,
 CASE WHEN d.estado='Validado' THEN gen_random_uuid() END,CASE WHEN d.estado='Validado' THEN repeat('c',64) END,
 CASE WHEN d.estado='Validado' THEN 'compras-b' END,CASE WHEN d.estado='Validado' THEN now() END
FROM presupuestos b JOIN documentos d ON d.empresa_id=b.empresa_id AND d.total_letras=b.huella_creacion
WHERE b.huella_creacion IN ('EMITIDO-LEGADO','PENDIENTE-LEGADO');
'@ | & $env:COMPRAS_PRUEBAS_PSQL $env:COMPRAS_PRUEBAS_DB -X -v ON_ERROR_STOP=1 -q
    if ($LASTEXITCODE) { throw 'Falló la preparación de unidades históricas.' }
    dotnet ef database update 20261225064651_FijarUnidadesDeProducto @ef
    if ($LASTEXITCODE) { throw 'Falló la migración de unidades.' }
    dotnet ef database update 20261226045000_RegistrarDespachosFisicosVenta @ef
    if ($LASTEXITCODE) { throw 'Falló la migración de despachos.' }
    if ($Devoluciones) {
      dotnet ef database update 20261226054131_RegistrarDevolucionesCliente @ef
      if ($LASTEXITCODE) { throw 'Falló la migración de devoluciones.' }
      dotnet ef database update 20261226210507_AjustarRestriccionesRespaldoFiscal @ef
      if ($LASTEXITCODE) { throw 'Falló la migración de respaldos fiscales.' }
    }
    @'
INSERT INTO documentos
SELECT (jsonb_populate_record(NULL::documentos, to_jsonb(d) || jsonb_build_object(
  'id', nextval(pg_get_serial_sequence('documentos','id')),
  'codigo_generacion', lower(d.codigo_generacion), 'total_letras', 'COLISION-ERP0701'))).*
FROM documentos d WHERE d.total_letras='EMITIDO-LEGADO';
'@ | & $env:COMPRAS_PRUEBAS_PSQL $env:COMPRAS_PRUEBAS_DB -X -v ON_ERROR_STOP=1 -q
    if ($LASTEXITCODE) { throw 'Falló preparar la colisión histórica sintética.' }
    dotnet ef database update 20261227200000_IdentidadFiscalNormalizada @ef
    if (!$LASTEXITCODE) { throw 'La migración aceptó una colisión histórica normalizada.' }
    & $env:COMPRAS_PRUEBAS_PSQL $env:COMPRAS_PRUEBAS_DB -X -v ON_ERROR_STOP=1 -q -c "DELETE FROM documentos WHERE total_letras='COLISION-ERP0701'"
    if ($LASTEXITCODE) { throw 'Falló retirar la colisión sintética.' }
    dotnet ef database update 20261227200000_IdentidadFiscalNormalizada @ef
    if ($LASTEXITCODE) { throw 'Falló la migración de identidad fiscal.' }
    if ($AnticipoCxC) {
      @'
INSERT INTO formas_pago(codigo,nombre,activo,created_at,updated_at)
VALUES ('01','Efectivo',true,now(),now()) ON CONFLICT(codigo) DO NOTHING;
INSERT INTO cobros_documentos(documento_id,forma_pago_id,importe,fecha_utc,desfase_minutos,zona_horaria,referencia,
  created_at,updated_at,creado_por,actualizado_por)
SELECT d.id,f.id,1.25,'2026-12-24 12:34:56+00',0,'UTC','HISTORICO-ANTES-0702',now(),now(),'compras-b','compras-b'
FROM documentos d CROSS JOIN formas_pago f WHERE d.total_letras='EMITIDO-LEGADO' AND f.codigo='01';
'@ | & $env:COMPRAS_PRUEBAS_PSQL $env:COMPRAS_PRUEBAS_DB -X -v ON_ERROR_STOP=1 -q
      if ($LASTEXITCODE) { throw 'Falló preparar el abono histórico sintético.' }
      $idAbonoHistorico = & $env:COMPRAS_PRUEBAS_PSQL $env:COMPRAS_PRUEBAS_DB -X -qAt -v ON_ERROR_STOP=1 -c "SELECT id FROM cobros_documentos WHERE referencia='HISTORICO-ANTES-0702'"
      if ($LASTEXITCODE -or $idAbonoHistorico -notmatch '^\d+$') { throw 'No se identificó el abono sintético.' }
      dotnet ef database update 20261227210000_VincularAnticipoCobro @ef
      if ($LASTEXITCODE) { throw 'Falló la migración del anticipo de CxC.' }
      $historico = & $env:COMPRAS_PRUEBAS_PSQL $env:COMPRAS_PRUEBAS_DB -X -qAt -v ON_ERROR_STOP=1 -c "SELECT count(*) FROM cobros_documentos c JOIN documentos d ON d.id=c.documento_id WHERE c.id=$idAbonoHistorico AND d.total_letras='EMITIDO-LEGADO' AND c.referencia='HISTORICO-ANTES-0702' AND c.importe=1.25 AND c.fecha_utc='2026-12-24 12:34:56+00' AND c.anticipo_id IS NULL"
      if ($LASTEXITCODE -or $historico -ne '1') { throw 'La migración alteró el abono histórico sintético.' }
    }
    dotnet ef database update 20261229034346_RegistrarInvalidacionDocumento @ef
    if ($LASTEXITCODE) { throw 'Falló la migración de invalidación de DTE.' }
    dotnet ef database update 20261229041132_RegistrarReintegroInvalidacion @ef
    dotnet ef database update 20261229050445_RegistrarAjusteRetorno @ef
    if ($LASTEXITCODE) { throw 'Falló la migración de reintegro de invalidación.' }
    if ($env:ERP0306_MODELO -eq '1') {
      dotnet ef database update 20270101232740_OperacionesInventario @ef
      if ($LASTEXITCODE) { throw 'Falló la migración local del modelo de operaciones de inventario.' }
      dotnet ef database update 20270102001012_TrazabilidadRecuperacionInventario @ef
      if ($LASTEXITCODE) { throw 'Falló la migración local de trazabilidad de recuperación.' }
      dotnet ef database update 20270102002038_RegistrarConteosInventario @ef
      if ($LASTEXITCODE) { throw 'Falló la migración local de conteos.' }
      dotnet ef database update 20270102003907_ReforzarIntegridadConteos @ef
      if ($LASTEXITCODE) { throw 'Falló reforzar la integridad local de conteos.' }
      if ($env:ERP0306_HIST_MIG -eq '1') {
        @'
DO $$
DECLARE emp bigint; ingreso bigint; producto bigint; origen bigint; derivado bigint; operacion bigint;
BEGIN
  SELECT i.empresa_id, i.id INTO emp, ingreso FROM ingresos_inventario i
    JOIN pertenencias_empresa p ON p.empresa_id=i.empresa_id AND p.usuario_id='compras-a' ORDER BY i.id LIMIT 1;
  IF ingreso IS NULL THEN RAISE EXCEPTION 'Falta ingreso sintético'; END IF;
  INSERT INTO productos(empresa_id,codigo,nombre,tipo_item_codigo,tipo_control_inventario,unidad_codigo)
    VALUES(emp,'FECHA-ORIGEN-UPGRADE','Origen histórico sintético','1','NINGUNO','59') RETURNING id INTO producto;
  INSERT INTO lineas_ingreso_inventario(empresa_id,ingreso_id,producto_id,bodega_id,estante_id,control,cantidad,costo_unitario,unidad)
    SELECT emp,ingreso,producto,bodega_id,estante_id,'NINGUNO',1,0.12345678,'59' FROM lineas_ingreso_inventario WHERE empresa_id=emp ORDER BY id LIMIT 1 RETURNING id INTO origen;
  INSERT INTO lineas_ingreso_inventario(empresa_id,ingreso_id,producto_id,bodega_id,estante_id,control,cantidad,costo_unitario,unidad,es_recuperacion)
    SELECT emp,ingreso,producto,bodega_id,estante_id,'NINGUNO',1,0.12345678,'59',true FROM lineas_ingreso_inventario WHERE id=origen RETURNING id INTO derivado;
  INSERT INTO operaciones_inventario(empresa_id,clave,huella,tipo,motivo,responsable,actor_id,fecha,confirmado_en_utc)
    VALUES(emp,gen_random_uuid(),'UPGRADE','recuperacion','Prueba','Operador','compras-a',current_date,now()) RETURNING id INTO operacion;
  INSERT INTO operacion_inventario_lineas(empresa_id,operacion_id,ingreso_linea_id,ingreso_derivado_linea_id,cantidad)
    VALUES(emp,operacion,origen,derivado,1);
END $$;
'@ | & $env:COMPRAS_PRUEBAS_PSQL $env:COMPRAS_PRUEBAS_DB -X -v ON_ERROR_STOP=1 -q
        if ($LASTEXITCODE) { throw 'Falló preparar recuperación histórica sintética.' }
      }
      dotnet ef database update 20270102005834_ConservarFechaOrigenRecuperado @ef
      if ($LASTEXITCODE) { throw 'Falló conservar la fecha de origen de recuperación.' }
      if ($env:ERP0306_HIST_MIG -eq '1') {
        $verificado=& $env:COMPRAS_PRUEBAS_PSQL $env:COMPRAS_PRUEBAS_DB -X -qAt -v ON_ERROR_STOP=1 -c "SELECT count(*) FROM lineas_ingreso_inventario d JOIN productos p ON p.id=d.producto_id JOIN ingresos_inventario i ON i.id=d.ingreso_id WHERE p.codigo='FECHA-ORIGEN-UPGRADE' AND d.es_recuperacion AND d.fecha_ingreso_original=i.fecha_recepcion"
        if ($LASTEXITCODE -or $verificado -ne '1') { throw 'La fecha histórica sintética no se conservó.' }
      }
    }
  } else {
    dotnet ef database update 20261224073119_RegistrarObligacionesCompras @ef
    if ($LASTEXITCODE) { throw 'Falló la migración de la base descartable.' }
    dotnet ef database update 20261224082423_VincularRecepcionesBajoPedido @ef
    if ($LASTEXITCODE) { throw 'Falló la migración de recepción bajo pedido.' }
    dotnet ef database update 20261224173859_RegistrarPagosProveedores @ef
    if ($LASTEXITCODE) { throw 'Falló la migración de pagos a proveedores.' }
    dotnet ef database update 20261224181041_HacerOpcionalRespaldoPagoProveedor @ef
    if ($LASTEXITCODE) { throw 'Falló la migración del comprobante opcional.' }
  }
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
  if ($Facturacion) { $dll = $dll.Replace('AnticipoLocal', $ConfiguracionFacturacion) }
  $api = Start-Process dotnet -ArgumentList @($dll,'--urls',$env:COMPRAS_PRUEBAS_API) -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $cluster 'api.out') -RedirectStandardError (Join-Path $cluster 'api.err')
  for ($i = 0; $i -lt 25; $i++) {
    try { if ((Invoke-RestMethod "$env:COMPRAS_PRUEBAS_API/health" -TimeoutSec 1).status -eq 'ok') { break } } catch { Start-Sleep -Milliseconds 250 }
    if ($api.HasExited) { throw "La API local terminó. Consulta $cluster." }
  }
  if ($Facturacion) { node Backend/TributoSV.Tests/FacturacionPresupuestoLocal.mjs }
  elseif ($PagosProveedor) { node Backend/TributoSV.Tests/PagosProveedorLocal.mjs }
  elseif ($ListadoIngresos) { node Backend/TributoSV.Tests/IngresosListadoLocal.mjs }
  elseif ($BajoPedido) { node Backend/TributoSV.Tests/AbastecimientoLocal.mjs }
  elseif ($SoloCierre) { node Backend/TributoSV.Tests/CuentasPorPagarCierre.local.mjs }
  else { node Backend/TributoSV.Tests/ComprasApi.local.mjs }
  if ($LASTEXITCODE) { throw "Falló la prueba local. Consulta $cluster." }
} finally {
  if ($api -and !$api.HasExited) { Stop-Process -Id $api.Id }
  if ($iniciado) { & "$Postgres/pg_ctl.exe" -D $cluster -m fast -w stop }
}
