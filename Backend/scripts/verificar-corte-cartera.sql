-- Compartido por la prevalidación y el corte. Solo consultas.
WITH
p AS (
  SELECT :'empresa_id'::bigint empresa, :'entrante_id'::text entrante,
         :'saliente_id'::text saliente, :'operador_id'::text operador
),
d AS (
  SELECT x.* FROM documentos x, p WHERE x.usuario_id = p.entrante AND x.empresa_id IS NULL
),
c AS (
  SELECT x.* FROM clientes x, p WHERE x.creado_por = p.entrante AND x.empresa_id IS NULL
),
m AS (
  SELECT x.* FROM emisores x WHERE x.id IN (SELECT emisor_id FROM d)
),
r AS (
  SELECT x.* FROM receptores x WHERE x.id IN (SELECT receptor_id FROM d)
),
co AS (
  SELECT x.* FROM cobros_documentos x WHERE x.documento_id IN (SELECT id FROM d)
),
nc AS (
  SELECT x.* FROM aplicaciones_notas_credito x
  WHERE x.documento_id IN (SELECT id FROM d) OR x.nota_id IN (SELECT id FROM d)
),
af AS (
  SELECT x.* FROM auditoria_financiera x
  WHERE x.documento_id IN (SELECT id FROM d) OR x.nota_id IN (SELECT id FROM d)
),
control AS (
  SELECT
    EXISTS (
      SELECT 1 FROM p JOIN empresas e ON e.id = p.empresa
      JOIN invitaciones_administrador i ON i.empresa_id = e.id
      JOIN "AspNetUsers" entrante ON entrante.id = p.entrante
      JOIN "AspNetUsers" saliente ON saliente.id = p.saliente
      JOIN "AspNetUsers" operador ON operador.id = p.operador
      WHERE p.entrante <> p.saliente AND NOT e.cartera_habilitada
        AND e.administrador_inicial_id = p.saliente AND i.aceptada_en_utc IS NOT NULL
        AND i.email_normalizado = saliente.normalized_email
        AND entrante.email_confirmed AND NOT entrante.reservada_para_empresa
        AND (entrante.lockout_end IS NULL OR entrante.lockout_end <= now())
        AND entrante.administracion_empresas_innovasal IS NULL
        AND saliente.administracion_empresas_innovasal IS NULL
        AND operador.administracion_empresas_innovasal IS TRUE AND NOT operador.reservada_para_empresa
        AND NOT EXISTS (SELECT 1 FROM pertenencias_empresa b WHERE b.usuario_id IN (p.entrante, p.operador))
        AND (SELECT array_agg(b.usuario_id) FROM pertenencias_empresa b WHERE b.empresa_id = e.id AND NOT b.solo_revision_presupuestos)
            = ARRAY[p.saliente]
        AND NOT EXISTS (SELECT 1 FROM documentos x WHERE x.empresa_id = e.id)
        AND NOT EXISTS (SELECT 1 FROM clientes x WHERE x.empresa_id = e.id)
        AND NOT EXISTS (SELECT 1 FROM emisores x WHERE x.empresa_id = e.id)
        AND NOT EXISTS (SELECT 1 FROM receptores x WHERE x.empresa_id = e.id)
        AND NOT EXISTS (SELECT 1 FROM cortes_cartera_empresa x WHERE x.empresa_id = e.id AND x.revertido_en_utc IS NULL)
    ) cuentas_validas,
    NOT EXISTS (
      SELECT 1 FROM documentos x WHERE x.id NOT IN (SELECT id FROM d)
        AND (x.emisor_id IN (SELECT id FROM m) OR x.receptor_id IN (SELECT id FROM r))
    ) AND NOT EXISTS (SELECT 1 FROM m WHERE empresa_id IS NOT NULL)
      AND NOT EXISTS (SELECT 1 FROM r WHERE empresa_id IS NOT NULL)
      AND NOT EXISTS (
        SELECT 1 FROM m
        WHERE NOT EXISTS (
          SELECT 1 FROM d WHERE d.emisor_id = m.id
           AND m.nombre = d.json_original #>> '{emisor,nombre}'
           AND m.nit IS NOT DISTINCT FROM d.json_original #>> '{emisor,nit}'))
      AND NOT EXISTS (
        SELECT 1 FROM r
        WHERE NOT EXISTS (
          SELECT 1 FROM d WHERE d.receptor_id = r.id
           AND r.nombre = d.json_original #>> '{receptor,nombre}'
           AND r.nit IS NOT DISTINCT FROM d.json_original #>> '{receptor,nit}'
           AND r.tipo_documento IS NOT DISTINCT FROM d.json_original #>> '{receptor,tipoDocumento}'
           AND r.num_documento IS NOT DISTINCT FROM d.json_original #>> '{receptor,numDocumento}'))
      partes_exclusivas,
    NOT EXISTS (SELECT 1 FROM nc WHERE documento_id NOT IN (SELECT id FROM d) OR nota_id NOT IN (SELECT id FROM d))
      AND NOT EXISTS (SELECT 1 FROM af WHERE documento_id NOT IN (SELECT id FROM d)
        OR (nota_id IS NOT NULL AND nota_id NOT IN (SELECT id FROM d)))
      AND NOT EXISTS (
        SELECT 1 FROM documento_relacionados rel JOIN documentos nota ON nota.id = rel.documento_id
        JOIN documentos destino ON upper(destino.codigo_generacion) = upper(rel.numero_documento)
        WHERE rel.tipo_generacion = 2 AND destino.tipo_dte = rel.tipo_documento
          AND destino.empresa_id IS NULL AND nota.empresa_id IS NULL
          AND ((nota.id IN (SELECT id FROM d)) <> (destino.id IN (SELECT id FROM d)))
      ) vinculos_internos,
    NOT EXISTS (
      SELECT 1 FROM c JOIN documentos x ON x.id NOT IN (SELECT id FROM d) AND x.empresa_id IS NULL
       JOIN receptores y ON y.id = x.receptor_id
      WHERE (c.tipo_documento = '36' AND c.identificacion_normalizada =
        regexp_replace(COALESCE(y.nit, CASE WHEN y.tipo_documento = '36' THEN y.num_documento END, ''), '[^0-9]', '', 'g'))
         OR (c.tipo_documento = y.tipo_documento AND c.identificacion_normalizada =
        upper(regexp_replace(COALESCE(y.num_documento, ''), '[^a-zA-Z0-9]', '', 'g')))
    ) clientes_exclusivos
)
SELECT cuentas_validas, partes_exclusivas, vinculos_internos, clientes_exclusivos,
  cuentas_validas AND partes_exclusivas AND vinculos_internos AND clientes_exclusivos
    AND EXISTS (SELECT 1 FROM d) AS habilitado,
  (SELECT count(*) FROM d) AS documentos, (SELECT count(*) FROM c) AS clientes,
  (SELECT count(*) FROM co) AS cobros, (SELECT count(*) FROM nc) AS aplicaciones_nc,
  (SELECT count(*) FROM d WHERE tipo_dte = '05') AS notas_dte,
  md5(jsonb_build_array(
    :'empresa_id', :'entrante_id', :'saliente_id', :'operador_id',
    (SELECT jsonb_agg(to_jsonb(d) ORDER BY id) FROM d),
    (SELECT jsonb_agg(to_jsonb(c) ORDER BY id) FROM c),
    (SELECT jsonb_agg(to_jsonb(m) ORDER BY id) FROM m),
    (SELECT jsonb_agg(to_jsonb(r) ORDER BY id) FROM r),
    (SELECT jsonb_agg(to_jsonb(co) ORDER BY id) FROM co),
    (SELECT jsonb_agg(to_jsonb(nc) ORDER BY id) FROM nc),
    (SELECT jsonb_agg(to_jsonb(af) ORDER BY id) FROM af)
  )::text) AS manifiesto
FROM control \gset corte_
