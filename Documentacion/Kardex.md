# Kardex y orden PEPS

Kardex consulta las líneas de ingresos confirmados de la empresa autenticada. El saldo inicial reúne las entradas anteriores al período y el saldo al cierre incluye todo el período filtrado. El cursor identifica la última línea mostrada y solo es válido dentro del alcance de la consulta. Cada página usa una lectura consistente de PostgreSQL. Actualizar vuelve a leer desde el inicio.

El orden de `InventarioController.OrdenPeps` es fecha de recepción, fecha de confirmación en UTC, ID de ingreso e ID de línea, todos ascendentes. Caducidad y costo corresponden a cada recepción, incluso para el mismo lote. Las series conservan su ubicación de recepción. Kardex incluye los lotes vencidos en la existencia física.

En Facturación, las sugerencias deberán aplicar ese orden a recepciones elegibles con saldo remanente y conservar el vínculo con cada línea consumida y su costo. El usuario confirmará los lotes y el servidor revalidará el saldo y la ubicación. La regla para despachar lotes vencidos requiere decisión antes de ese hito. Presupuestos solo consultará existencias.
