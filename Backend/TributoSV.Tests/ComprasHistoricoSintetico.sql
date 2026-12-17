BEGIN;
INSERT INTO "AspNetUsers" (id, email, email_confirmed, phone_number_confirmed, two_factor_enabled, lockout_enabled, access_failed_count)
SELECT id, id || '@example.test', true, false, false, false, 0
FROM (VALUES ('compras-a'), ('compras-a2'), ('compras-b'), ('compras-sin-empresa')) AS usuarios(id)
ON CONFLICT (id) DO NOTHING;
INSERT INTO empresas (razon_social, creada_por_id, creada_en_utc, nit_normalizado)
VALUES ('Empresa sintética A', 'compras-a', now(), '00000070000001'),
       ('Empresa sintética B', 'compras-b', now(), '00000070000002');
INSERT INTO pertenencias_empresa (usuario_id, empresa_id)
SELECT usuarios.id, empresas.id
FROM (VALUES ('compras-a','00000070000001'), ('compras-a2','00000070000001'), ('compras-b','00000070000002')) AS usuarios(id,nit)
JOIN empresas ON empresas.nit_normalizado = usuarios.nit;
INSERT INTO "CAT012" (codigo, nombre, created_at, updated_at)
VALUES ('06', 'San Salvador', now(), now()) ON CONFLICT DO NOTHING;
INSERT INTO "CAT013" (departamento, codigo, nombre, created_at, updated_at)
VALUES ('06', '23', 'Municipio sintético', now(), now()) ON CONFLICT DO NOTHING;
INSERT INTO "CAT008" (departamento, codigo, nombre, created_at, updated_at)
VALUES ('06', '03', 'Distrito sintético', now(), now()) ON CONFLICT DO NOTHING;
INSERT INTO "CAT019" (codigo, nombre, created_at, updated_at)
VALUES ('62010', 'Actividad de prueba', now(), now()) ON CONFLICT DO NOTHING;
INSERT INTO "CAT011" (codigo, nombre, created_at, updated_at)
VALUES ('1', 'Bien', now(), now()) ON CONFLICT DO NOTHING;
INSERT INTO "CAT014" (codigo, nombre, created_at, updated_at)
VALUES ('59', 'Unidad', now(), now()) ON CONFLICT DO NOTHING;
INSERT INTO "CAT020" (codigo, nombre, created_at, updated_at)
VALUES ('MX', 'México', now(), now()) ON CONFLICT DO NOTHING;
INSERT INTO proveedores (empresa_id,tipo_persona,nombre,nit,nrc,actividad,departamento,municipio,distrito,complemento,telefono,correo,creado_por,creado_en_utc)
SELECT id,'2','Proveedor sintético local','00000079999999','345678','62010','06','23','03','Calle de prueba','22220000',
       'local@example.test','compras-a',now() FROM empresas WHERE nit_normalizado='00000070000001';
INSERT INTO compras (empresa_id,proveedor_id,codigo_generacion,tipo,version,ambiente,numero_control,fecha_emision,
                     moneda,total,identificador_emisor,nrc_emisor,confirmado_por,confirmado_en_utc,receptor_confirmado_expresamente)
SELECT empresa_id,id,'36A48BAF-1242-4277-BBEB-70A4E6081C9A','01',2,'00','DTE-01-M001P001-000000000987654',
       '2025-02-01','USD',21,nit,nrc,'compras-a',now(),true FROM proveedores WHERE nit='00000079999999';
INSERT INTO productos (empresa_id,nombre,tipo_item_codigo,codigo,tipo_control_inventario)
SELECT id,'Producto histórico sintético','1','HISTORICO','LOTE' FROM empresas WHERE nit_normalizado='00000070000001';
INSERT INTO bodegas (empresa_id,codigo,nombre)
SELECT id,'HIST-B','Bodega histórica' FROM empresas WHERE nit_normalizado='00000070000001';
INSERT INTO estantes (bodega_id,codigo,nombre)
SELECT id,'HIST-E','Estante histórico' FROM bodegas WHERE codigo='HIST-B';
INSERT INTO ingresos_inventario (empresa_id,clave,huella,fecha_recepcion,confirmado_por,confirmado_en_utc,proveedor_id,
                                tipo_documento_respaldo,numero_documento_respaldo)
SELECT empresa_id,'faa512bf-a664-4fc4-95ab-15597d25d61d',repeat('0',64),'2025-02-05','compras-a',now(),id,
       'Factura','HIST-IMPORTANTE-001' FROM proveedores WHERE nit='00000079999999';
INSERT INTO lineas_ingreso_inventario (empresa_id,ingreso_id,producto_id,bodega_id,estante_id,control,cantidad,costo_unitario,lote,caducidad)
SELECT i.empresa_id,i.id,p.id,b.id,e.id,'LOTE',6,2.12345678,'LOTE HISTÓRICO','2028-02-01'
FROM ingresos_inventario i JOIN productos p USING (empresa_id) JOIN bodegas b USING (empresa_id)
JOIN estantes e ON e.bodega_id=b.id WHERE i.clave='faa512bf-a664-4fc4-95ab-15597d25d61d';
COMMIT;
