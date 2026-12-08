\set ON_ERROR_STOP on
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL TIME ZONE 'UTC';
\ir verificar-corte-cartera.sql
\echo Habilitado :corte_habilitado Cuentas :corte_cuentas_validas Partes :corte_partes_exclusivas Vinculos :corte_vinculos_internos ClientesExclusivos :corte_clientes_exclusivos
\echo DTE :corte_documentos Clientes :corte_clientes Cobros :corte_cobros NotasDTE :corte_notas_dte AplicacionesNC :corte_aplicaciones_nc
\echo Manifiesto :corte_manifiesto
ROLLBACK;
