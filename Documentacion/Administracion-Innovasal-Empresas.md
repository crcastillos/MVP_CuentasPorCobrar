# Administración INNOVASAL → Empresas

Para habilitar el módulo, aplicar la migración `AgregarAdministracionEmpresasInnovasal` en el destino revisado antes de publicar la API. La migración deja el permiso interno desactivado para todas las cuentas y crea las tablas vacías. La asignación de cuentas de Identity a empresas se realiza de forma explícita. Los documentos, clientes y cobros históricos conservan su acceso legado.

## Habilitar la primera cuenta interna

Un operador autorizado de base de datos debe verificar quién controla la cuenta Identity y confirmar que es una cuenta interna dedicada, con correo confirmado y sin empresa asignada. Registrar la autorización y su responsable en el proceso operativo antes de habilitarla. El rol genérico `Admin` conserva sus capacidades legadas y el permiso interno se administra por separado.

En una sesión interactiva de `psql` conectada al destino revisado, introducir el identificador exacto de Identity. Revisar el correo devuelto por el primer comando con la autorización recibida antes de ejecutar el segundo. La transacción y el bloqueo de cuenta evitan que se asigne simultáneamente como administradora de una empresa.

```sql
\prompt 'ID verificado de la cuenta Identity: ' cuenta_id
BEGIN;
SELECT id, email, email_confirmed
FROM "AspNetUsers"
WHERE id = :'cuenta_id'
FOR UPDATE;
```

```sql
UPDATE "AspNetUsers" AS cuenta
SET administracion_empresas_innovasal = TRUE
WHERE cuenta.id = :'cuenta_id'
  AND cuenta.email IS NOT NULL
  AND cuenta.email_confirmed
  AND (cuenta.lockout_end IS NULL OR cuenta.lockout_end <= CURRENT_TIMESTAMP)
  AND cuenta.administracion_empresas_innovasal IS DISTINCT FROM TRUE
  AND NOT EXISTS (
    SELECT 1 FROM pertenencias_empresa WHERE usuario_id = cuenta.id
  )
RETURNING cuenta.id, cuenta.email;
```

Ejecutar `COMMIT` si el permiso se habilitó para la cuenta autorizada. Ante cualquier discrepancia, ejecutar `ROLLBACK`. Iniciar sesión con esa cuenta y abrir **Administración INNOVASAL → Empresas**. Para revocar el permiso, un operador autorizado debe establecer ese campo en `FALSE` para el mismo ID y registrar la revocación. Reservar `NULL` para las cuentas legadas. La API evalúa el permiso vigente en cada solicitud.

## Alta de una empresa

La migración `AmpliarFichaFiscalEmpresa` agrega campos anulables de forma aditiva. Incorpora Natural (`1`) y Jurídica (`2`) en CAT-029 cuando falta el código y conserva las filas del catálogo ya presentes. Antes de habilitar el formulario en otro entorno, verificar las dos opciones activas y revisar en solo lectura si los datos fiscales preexistentes presentan conflictos. Documentar y detener el cambio ante discrepancias. Las fichas históricas conservan su nombre, NIT y pertenencia.

Para una persona natural, registrar el NIT, el DUI o ambos en sus campos respectivos. Elegir el identificador fiscal solo si consta en el registro. Para una jurídica, ingresar NIT y NRC propios. El correo fiscal se captura por separado. Para reproducir un duplicado en la prueba aislada, registrar dos solicitudes jurídicas con NIT y cuentas elegibles distintos y el mismo NRC con variantes de guiones. La primera alta exitosa conserva el NRC y la otra devuelve un conflicto. Revisar el dato de la solicitud antes de reintentar con el identificador correcto.

Confirmar el NIT y la razón social. Buscar por correo completo una cuenta de Identity ya aprovisionada y verificada para esa empresa. Revisar el nombre y correo devueltos y confirmar explícitamente la asignación. La cuenta debe estar sin otra pertenencia y ser ajena a la administración interna. Guardar la empresa antes de entregar el acceso a la persona administradora. Al confirmar, se guardan la empresa, la pertenencia y la auditoría en la misma transacción. La cuenta asignada verá únicamente su empresa al entrar.

## Alta por invitación

Aplicar `InvitarAdministradorEmpresa` en el destino autorizado antes de publicar la API. Configurar `Invitaciones__Origen` con el origen HTTPS de la SPA y habilitar el SMTP existente. El servidor usa ese origen para construir el enlace. La ruta `/aceptar-invitacion` debe servir la SPA. Para pruebas se permite un origen HTTP en loopback.

Para un correo nuevo, confirmar el destinatario en la pantalla de alta. La empresa y la invitación quedan registradas juntas. Si el envío falla o vence el enlace de 48 horas, reenviar desde la fila de esa empresa. Cada reenvío genera un enlace nuevo y deja sin efecto el anterior. Los envíos recientes tienen un intervalo de protección de 45 segundos. La cuenta se crea al aceptar la invitación, queda vinculada a esa empresa e inicia sesión por código. La invitación no inicia una sesión.

Las cuentas existentes solo se reutilizan si fueron reservadas expresamente para empresas. La migración conserva los permisos existentes. Para una cuenta confirmada dedicada al alta y con autorización registrada, un operador de base de datos verifica el ID, correo, roles, ausencia de pertenencia y de uso operativo. Puede establecer `reservada_para_empresa = TRUE` exclusivamente para ese ID, registrando responsable y fecha. Esa cuenta conserva acceso a su perfil y queda fuera del ámbito legado. Mantener fuera de la reserva a las cuentas internas, Admin y operativas. El alta revalida estos controles en el servidor.

La prueba local se ejecuta con `node scripts/check-empresas-local.mjs`. Requiere PostgreSQL 17, `dotnet ef` y Edge, con rutas alternativas mediante `EMPRESAS_TEST_POSTGRES_BIN` y `EMPRESAS_TEST_CHROMIUM`. La opción `--solo-api` omite Edge. La prueba crea su propio clúster y su capturador SMTP en loopback, genera credenciales efímeras y usa únicamente datos sintéticos.
