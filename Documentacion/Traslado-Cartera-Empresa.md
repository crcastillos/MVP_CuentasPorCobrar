# Traslado de cartera legada a una empresa

La migración `AislarCarteraEmpresa` añade propiedad por empresa a DTE, clientes y sus partes fiscales. Las filas existentes conservan sus identificadores, autoría y propietario anterior hasta que se ejecute un corte explícito. Una empresa con cartera habilitada accede a sus DTE, clientes, cobros, notas, reportes y exportaciones. Las cuentas legadas consultan su cartera anterior y las empresas sin cartera habilitada conservan el alcance de su perfil. Los catálogos que necesita la operación se consultan en modo lectura.

El administrador efectivo se obtiene de `pertenencias_empresa`. El alta inicial y la invitación aceptada quedan como hechos históricos. El corte conserva ambos y registra la entrega de la cartera en `cortes_cartera_empresa`. El saliente queda reservado para empresa, con acceso a su perfil personal, aunque tuviera un rol anterior. La cuenta entrante conserva la sesión y la autoría. Las solicitudes de cartera en curso terminan antes del corte. Las nuevas esperan el mismo bloqueo y consultan la pertenencia vigente al continuar.

## Prevalidar y ensayar

1. Revisar el destino y programar por separado la migración aditiva y la publicación de la versión que usa el bloqueo. Confirmar que todas las instancias que atienden la cartera usen esa versión antes del corte. Los scripts se ejecutan desde el directorio del repositorio con `psql -X` y una conexión verificada. La cuenta SQL debe estar autorizada a ejecutar el corte.
2. Pasar por separado `-v empresa_id=ID`, `-v entrante_id=ID_IDENTITY`, `-v saliente_id=ID_IDENTITY` y `-v operador_id=ID_IDENTITY_INTERNO`. Revisar los cuatro IDs por medios autorizados, junto con los correos y la pertenencia actual. Ejecutar `-f Backend/scripts/prevalidar-corte-cartera.sql`. El script abre una transacción de solo lectura y devuelve los conteos, los controles y el manifiesto. El manifiesto es una huella de verificación de la selección y sus datos.
3. Confirmar `Habilitado t` y cotejar DTE, clientes, cobros, notas y aplicaciones de nota de crédito con la línea base revisada. Cuentas inconsistentes, partes fiscales compartidas o sin origen verificable, vínculos a DTE ajenos y fichas usadas por otro dueño bloquean el corte. Ante un bloqueo, conservar las filas y revisar la titularidad por separado.
4. Con las mismas variables, pasar `-v manifiesto_esperado=HUELLA_REVISADA`, `-v confirmar=false` y `-f Backend/scripts/aplicar-corte-cartera.sql`. Ensaya las operaciones y revierte la transacción. El script vuelve a comprobar el manifiesto bajo el bloqueo. Una diferencia requiere otra prevalidación.

## Confirmar o revertir

Con el ensayo satisfactorio y la autorización operativa, ejecutar el mismo archivo con `-v confirmar=true`. Registrar el número de corte devuelto. Verificar que la sesión de la cuenta entrante muestra la empresa y su cartera, que los conteos, saldos y vínculos coinciden con la línea base, y que la cuenta saliente conserva solo su perfil. La administración interna queda fuera del corte.

Para revertir un corte antes de que haya movimientos posteriores, usar `Backend/scripts/revertir-corte-cartera.sql` con `-v corte_id=ID`, `-v operador_id=ID_IDENTITY_INTERNO` y empezar por `-v confirmar=false`. El script verifica que las filas siguen en su versión del corte y que las pertenencias permiten restaurar el estado anterior. Con `confirmar=true`, restaura el ámbito previo y registra la reversión. Si hay actividad posterior o un conflicto de unicidad, la reversión se detiene y se requiere una revisión independiente. Este procedimiento presume que las operaciones de cartera se realizan a través de la API.

## Prueba local

`node scripts/check-empresas-local.mjs` crea un PostgreSQL y un SMTP descartables en loopback. Prueba la migración, el manifiesto en solo lectura, el ensayo, el corte efectivo y la reversión. Cubre actividad ajena, una segunda empresa con las mismas claves fiscales, el acceso desde Edge y la consistencia de JSON, notas, saldos, auditoría y exportaciones. `--solo-api` omite Edge.
