-- Ejecutar solo en una base PostgreSQL local descartable con la migración aplicada.
BEGIN;
DO $test$
DECLARE
    codigo text;
    total integer;
    codigo_real text;
    codigo_ajeno text;
BEGIN
    FOREACH codigo IN ARRAY ARRAY['CAT008','CAT011','CAT012','CAT013','CAT014','CAT015','CAT019','CAT020','CAT022','CAT029','CAT032']
    LOOP
        SELECT count(*) INTO total
        FROM pg_constraint c
        JOIN pg_class t ON t.oid = c.conrelid
        WHERE t.relname = codigo AND c.confrelid = 'catalogos_maestros'::regclass
          AND c.contype = 'f' AND c.confdeltype = 'r' AND c.convalidated;
        IF total <> 1 THEN RAISE EXCEPTION 'Falta la FK RESTRICT en %', codigo; END IF;

        BEGIN
            EXECUTE format('INSERT INTO %I (codigo,nombre,activo,created_at,updated_at%s) VALUES (''FKTEST'',''Sintético'',true,now(),now()%s) RETURNING catalogo_codigo',
                codigo, CASE WHEN codigo IN ('CAT008','CAT013') THEN ',departamento' ELSE '' END,
                CASE WHEN codigo IN ('CAT008','CAT013') THEN ',''01''' ELSE '' END) INTO codigo_real;
            IF codigo_real <> codigo THEN RAISE EXCEPTION 'DEFAULT incorrecto en %', codigo; END IF;

            BEGIN
                DELETE FROM catalogos_maestros m WHERE m.codigo = codigo_real;
                RAISE EXCEPTION 'DELETE permitió una fila activa en %', codigo_real;
            EXCEPTION WHEN foreign_key_violation THEN NULL;
            END;

            EXECUTE format('UPDATE %I SET activo = false', codigo_real);
            BEGIN
                DELETE FROM catalogos_maestros m WHERE m.codigo = codigo_real;
                RAISE EXCEPTION 'DELETE permitió filas exclusivamente inactivas en %', codigo_real;
            EXCEPTION WHEN foreign_key_violation THEN NULL;
            END;

            codigo_ajeno := CASE WHEN codigo_real = 'CAT008' THEN 'CAT012' ELSE 'CAT008' END;
            BEGIN
                EXECUTE format('UPDATE %I SET catalogo_codigo = %L WHERE codigo = ''FKTEST''', codigo_real, codigo_ajeno);
                RAISE EXCEPTION 'Se aceptó un código de catálogo ajeno en %', codigo_real;
            EXCEPTION WHEN check_violation THEN NULL;
            END;
            BEGIN
                EXECUTE format('UPDATE %I SET catalogo_codigo = NULL WHERE codigo = ''FKTEST''', codigo_real);
                RAISE EXCEPTION 'Se aceptó NULL en %', codigo_real;
            EXCEPTION WHEN not_null_violation THEN NULL;
            END;
        END;
    END LOOP;

    INSERT INTO catalogos_maestros (codigo,titulo,descripcion) VALUES ('FKTEST','Vacío','Sintético');
    DELETE FROM catalogos_maestros m WHERE m.codigo = 'FKTEST';
    IF NOT FOUND THEN RAISE EXCEPTION 'No se pudo eliminar un encabezado vacío'; END IF;
END
$test$;
ROLLBACK;
