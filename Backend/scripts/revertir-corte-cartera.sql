\set ON_ERROR_STOP on
BEGIN;
SET LOCAL lock_timeout = '15s';
SELECT pg_advisory_xact_lock(570167193860411);

SELECT 1 FROM "AspNetUsers"
WHERE id IN (SELECT entrante_id FROM cortes_cartera_empresa WHERE id = :'corte_id'::bigint
             UNION SELECT saliente_id FROM cortes_cartera_empresa WHERE id = :'corte_id'::bigint
             UNION SELECT :'operador_id')
ORDER BY id FOR UPDATE;

SELECT EXISTS (
  SELECT 1 FROM cortes_cartera_empresa t JOIN empresas e ON e.id = t.empresa_id
   JOIN "AspNetUsers" entrante ON t.entrante_id = entrante.id
   JOIN "AspNetUsers" saliente ON t.saliente_id = saliente.id
   WHERE t.id = :'corte_id'::bigint AND t.revertido_en_utc IS NULL AND e.cartera_habilitada
     AND entrante.reservada_para_empresa AND entrante.administracion_empresas_innovasal IS NULL
     AND saliente.reservada_para_empresa AND saliente.administracion_empresas_innovasal IS NULL
     AND NOT EXISTS (SELECT 1 FROM pertenencias_empresa b WHERE b.usuario_id = saliente.id)
     AND (SELECT array_agg(b.usuario_id) FROM pertenencias_empresa b WHERE b.empresa_id = e.id AND NOT b.solo_revision_presupuestos) = ARRAY[t.entrante_id]
     AND EXISTS (SELECT 1 FROM "AspNetUsers" u WHERE u.id = :'operador_id'
        AND u.administracion_empresas_innovasal IS TRUE AND NOT u.reservada_para_empresa
        AND NOT EXISTS (SELECT 1 FROM pertenencias_empresa b WHERE b.usuario_id = u.id))
     AND (SELECT array_agg(x.id ORDER BY x.id) FROM documentos x
          WHERE x.empresa_id = e.id AND x.xmin::text = t.version_filas) = t.documentos
     AND ARRAY(SELECT x.id FROM clientes x
          WHERE x.empresa_id = e.id AND x.xmin::text = t.version_filas ORDER BY x.id) = t.clientes
     AND ARRAY(SELECT x.id FROM emisores x
          WHERE x.empresa_id = e.id AND x.xmin::text = t.version_filas ORDER BY x.id) = t.emisores
     AND ARRAY(SELECT x.id FROM receptores x
          WHERE x.empresa_id = e.id AND x.xmin::text = t.version_filas ORDER BY x.id) = t.receptores
     AND (SELECT count(*) FROM documentos x WHERE x.empresa_id = e.id) = cardinality(t.documentos)
     AND (SELECT count(*) FROM clientes x WHERE x.empresa_id = e.id) = cardinality(t.clientes)
     AND (SELECT count(*) FROM emisores x WHERE x.empresa_id = e.id) = cardinality(t.emisores)
     AND (SELECT count(*) FROM receptores x WHERE x.empresa_id = e.id) = cardinality(t.receptores)
) AS puede_revertir \gset
\if :puede_revertir
\else
  DO $$ BEGIN RAISE EXCEPTION 'Reversión bloqueada. Hay actividad posterior o cambios de pertenencia.'; END $$;
\endif

UPDATE documentos x SET empresa_id = NULL FROM cortes_cartera_empresa t
WHERE t.id = :'corte_id'::bigint AND x.id = ANY(t.documentos);
UPDATE clientes x SET empresa_id = NULL FROM cortes_cartera_empresa t
WHERE t.id = :'corte_id'::bigint AND x.id = ANY(t.clientes);
UPDATE emisores x SET empresa_id = NULL FROM cortes_cartera_empresa t
WHERE t.id = :'corte_id'::bigint AND x.id = ANY(t.emisores);
UPDATE receptores x SET empresa_id = NULL FROM cortes_cartera_empresa t
WHERE t.id = :'corte_id'::bigint AND x.id = ANY(t.receptores);
DELETE FROM pertenencias_empresa x USING cortes_cartera_empresa t
WHERE t.id = :'corte_id'::bigint AND x.usuario_id = t.entrante_id AND x.empresa_id = t.empresa_id;
INSERT INTO pertenencias_empresa (usuario_id, empresa_id)
SELECT saliente_id, empresa_id FROM cortes_cartera_empresa WHERE id = :'corte_id'::bigint;
UPDATE "AspNetUsers" u SET reservada_para_empresa = CASE WHEN u.id = t.saliente_id THEN t.saliente_reservada ELSE FALSE END,
  concurrency_stamp = gen_random_uuid()::text FROM cortes_cartera_empresa t
WHERE t.id = :'corte_id'::bigint AND u.id IN (t.entrante_id, t.saliente_id);
UPDATE empresas e SET cartera_habilitada = FALSE FROM cortes_cartera_empresa t
WHERE t.id = :'corte_id'::bigint AND e.id = t.empresa_id;
UPDATE cortes_cartera_empresa SET revertido_en_utc = clock_timestamp(), revertido_por_id = :'operador_id'
WHERE id = :'corte_id'::bigint;
\if :confirmar
  COMMIT;
\else
  ROLLBACK;
\endif
