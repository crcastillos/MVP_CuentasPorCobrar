\set ON_ERROR_STOP on
BEGIN;
SET LOCAL TIME ZONE 'UTC';
SET LOCAL lock_timeout = '15s';
SELECT pg_advisory_xact_lock(570167193860411);
SELECT 1 FROM empresas WHERE id = :'empresa_id'::bigint FOR UPDATE;
SELECT 1 FROM "AspNetUsers" WHERE id IN (:'entrante_id', :'saliente_id', :'operador_id') ORDER BY id FOR UPDATE;
\ir verificar-corte-cartera.sql
SELECT :'corte_habilitado'::boolean AND :'corte_manifiesto' = :'manifiesto_esperado' AS puede_aplicar \gset
\if :puede_aplicar
\else
  DO $$ BEGIN RAISE EXCEPTION 'Corte bloqueado. Hay cambios o conflictos. Repite la prevalidación.'; END $$;
\endif

INSERT INTO cortes_cartera_empresa (empresa_id, entrante_id, saliente_id, operador_id, ejecutado_por_db,
    version_filas, saliente_reservada, documentos, clientes, emisores, receptores, aplicado_en_utc)
SELECT :'empresa_id'::bigint, :'entrante_id', :'saliente_id', :'operador_id', current_user,
       pg_current_xact_id()::xid::text,
       (SELECT reservada_para_empresa FROM "AspNetUsers" WHERE id = :'saliente_id'),
       ARRAY(SELECT id FROM documentos WHERE empresa_id IS NULL AND usuario_id = :'entrante_id' ORDER BY id),
       ARRAY(SELECT id FROM clientes WHERE empresa_id IS NULL AND creado_por = :'entrante_id' ORDER BY id),
       ARRAY(SELECT DISTINCT emisor_id FROM documentos WHERE empresa_id IS NULL AND usuario_id = :'entrante_id' ORDER BY emisor_id),
       ARRAY(SELECT DISTINCT receptor_id FROM documentos WHERE empresa_id IS NULL AND usuario_id = :'entrante_id' ORDER BY receptor_id),
       clock_timestamp()
RETURNING id AS corte_id \gset

UPDATE emisores x SET empresa_id = t.empresa_id FROM cortes_cartera_empresa t
WHERE t.id = :corte_id AND x.id = ANY(t.emisores);
UPDATE receptores x SET empresa_id = t.empresa_id FROM cortes_cartera_empresa t
WHERE t.id = :corte_id AND x.id = ANY(t.receptores);
UPDATE documentos x SET empresa_id = t.empresa_id FROM cortes_cartera_empresa t
WHERE t.id = :corte_id AND x.id = ANY(t.documentos);
UPDATE clientes x SET empresa_id = t.empresa_id FROM cortes_cartera_empresa t
WHERE t.id = :corte_id AND x.id = ANY(t.clientes);

UPDATE "AspNetUsers" SET reservada_para_empresa = TRUE, concurrency_stamp = gen_random_uuid()::text
WHERE id IN (:'entrante_id', :'saliente_id');
DELETE FROM pertenencias_empresa WHERE usuario_id = :'saliente_id' AND empresa_id = :'empresa_id'::bigint;
INSERT INTO pertenencias_empresa (usuario_id, empresa_id) VALUES (:'entrante_id', :'empresa_id'::bigint);
UPDATE empresas SET cartera_habilitada = TRUE WHERE id = :'empresa_id'::bigint;
\if :confirmar
  COMMIT;
  \echo Corte confirmado :corte_id
\else
  ROLLBACK;
  \echo Ensayo revertido
\endif
