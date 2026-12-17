# Numeración comercial de presupuestos

La API usa como `referencia` el número comercial de la versión 1 y, si está vacío, el ID de esa versión. Todas las versiones comparten la referencia visible. Sus IDs siguen identificando el detalle, el documento y las acciones, y siguen vinculando líneas y eventos. El listado, el detalle y el documento conservan el contrato `referencia`.

La migración `20261214184359_AgregarNumeracionComercialPresupuestos` agrega la columna, las series y el índice único de referencias efectivas por empresa. La migración deja las series desactivadas. Una vez activada una serie, el alta reserva un número con `UPDATE … RETURNING` dentro de la misma transacción. El reintento idempotente se resuelve antes de reservar. Las ediciones y las nuevas versiones no reservan números.

## Activación en Finanzas

1. Verificar en lectura la base `db_aa20c2_finanzas`, la identidad fiscal de INNOVASAL (`empresa_id = 1`), la migración anterior de revisor dedicado y la coincidencia de P-1 con el ID, grupo, cliente y estado esperados de la versión 1. Confirmar la relación entre la razón social registrada y la marca INNOVASAL antes de activar. Revisar las referencias efectivas desde 11351 y guardar una comprobación previa de IDs, fechas, líneas y eventos del grupo para compararla después.
2. Aplicar solo la migración de numeración. Coordinar el reemplazo del backend que atiende Finanzas antes de activar la serie. El backend anterior sigue mostrando el número derivado del ID y puede crear presupuestos sin reservar un correlativo.
3. Ejecutar `Backend/scripts/activar-serie-presupuestos-innovasal.sql` en `psql` con `base_esperada`, `nit_esperado`, `razon_social_md5_esperada` (el resultado de `md5(razon_social)`), `grupo_esperado`, `estado_esperado` y `cliente_esperado`, capturados en el paso 1. El script bloquea las dos tablas durante la transacción y vuelve a comprobar las precondiciones. Asigna 11351 a la primera versión de P-1 y fija 11352 como siguiente número.
4. Confirmar por lectura la referencia y el siguiente número. Comparar los datos del grupo con el paso 1 y comprobar que la única serie activada por la operación es la de INNOVASAL. Consultar el detalle y el documento desde el backend actualizado cuando esté disponible. Los archivos exportados previamente conservan la referencia impresa originalmente.

## Reversión

Antes de revertir, detener temporalmente las altas de Presupuestos de INNOVASAL y verificar si se emitió P-11351 o si se consumió algún correlativo. Si se emitió alguno, conservar su número y el contador y corregir hacia adelante con un backend que mantenga el contrato.

Si no hubo emisión y el contador sigue en 11352, ejecutar una transacción con el mismo orden de bloqueo del script de activación. Exigir exactamente la fila de serie de empresa 1 con `siguiente_numero = 11352` y el mismo grupo verificado con ID 1, versión 1 y `numero_comercial = 11351`. Eliminar esa fila de serie y poner `numero_comercial` en `NULL` solo en esa versión. Si una condición falla, abortar. Mantener el esquema aditivo durante el ajuste. El `Down` de EF se protege contra la pérdida de números y series activos.
