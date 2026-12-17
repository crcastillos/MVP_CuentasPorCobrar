\set ON_ERROR_STOP on

BEGIN;
SET LOCAL lock_timeout = '5s';
SELECT set_config('serie_presupuesto.base', :'base_esperada', true) AS base_confirmada,
       set_config('serie_presupuesto.nit', :'nit_esperado', true) AS nit_confirmado,
       set_config('serie_presupuesto.razon_social_md5', :'razon_social_md5_esperada', true) AS razon_social_confirmada,
       set_config('serie_presupuesto.grupo', :'grupo_esperado', true) AS grupo_confirmado,
       set_config('serie_presupuesto.estado', :'estado_esperado', true) AS estado_confirmado,
       set_config('serie_presupuesto.cliente', :'cliente_esperado', true) AS cliente_confirmado
\gset

LOCK TABLE presupuesto_series, presupuestos IN SHARE ROW EXCLUSIVE MODE;

DO $$
BEGIN
    IF current_database() <> current_setting('serie_presupuesto.base') THEN
        RAISE EXCEPTION 'La base conectada difiere de la verificada';
    END IF;

    PERFORM 1 FROM empresas
    WHERE id = 1 AND cartera_habilitada
        AND nit_normalizado = current_setting('serie_presupuesto.nit')
        AND md5(razon_social) = current_setting('serie_presupuesto.razon_social_md5')
    FOR SHARE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'La empresa INNOVASAL difiere de la verificada';
    END IF;

    IF EXISTS (SELECT 1 FROM presupuesto_series WHERE empresa_id = 1) THEN
        RAISE EXCEPTION 'INNOVASAL ya tiene una serie de presupuestos';
    END IF;

    IF EXISTS (
        SELECT 1 FROM presupuestos WHERE empresa_id = 1 AND numero_version = 1
            AND COALESCE(numero_comercial, id) >= 11351
    ) THEN
        RAISE EXCEPTION 'Una referencia existente ocupa el rango de la serie';
    END IF;

    UPDATE presupuestos SET numero_comercial = 11351
    WHERE id = 1 AND empresa_id = 1 AND numero_version = 1
        AND numero_comercial IS NULL AND grupo_version = current_setting('serie_presupuesto.grupo')::uuid
        AND estado = current_setting('serie_presupuesto.estado')
        AND cliente_id = current_setting('serie_presupuesto.cliente')::bigint;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'P-1 difiere del presupuesto verificado';
    END IF;

    INSERT INTO presupuesto_series (empresa_id, siguiente_numero) VALUES (1, 11352);
END $$;

COMMIT;
