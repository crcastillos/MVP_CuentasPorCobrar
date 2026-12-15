# Revisión de presupuestos

La referencia identifica el presupuesto. Cada envío a revisión congela una versión concreta. El historial registra quién envió, editó, comentó, tomó una decisión o creó la siguiente versión. Las notas informativas conservan el estado. La última versión aprobada sigue siendo la referencia comercial mientras esté vigente y hasta que se apruebe otra.

## Habilitación de revisores

La migración deja el permiso de decisión desactivado en todas las pertenencias. La habilitación es explícita por pertenencia de una cuenta de la misma empresa con cartera habilitada. Requiere identificar la empresa y la cuenta y contar con autorización para ese cambio de datos. Esta entrega no añade un administrador de permisos ni concede acceso a ningún usuario. El servidor impide decidir a quien creó, envió o editó la versión, incluso si su pertenencia está habilitada.

La vigencia incluye el día indicado según la fecha de El Salvador. Una versión vencida conserva su estado e historial. Puede recibir comentarios, correcciones o rechazo. El envío y la aprobación requieren vigencia.

## Revisor dedicado

La migración `20261214150517_AgregarRevisorDedicadoPresupuestos` incorpora el indicador `solo_revision_presupuestos`, desactivado por defecto. Un revisor dedicado habilitado consulta las versiones enviadas de su empresa, comenta y decide con las reglas vigentes. Las versiones en borrador, sus selectores y los demás módulos quedan fuera de su acceso.

La API tiene un comando local de provisión, sin publicar una ruta administrativa. Recibe el ID de la empresa, el correo exacto y el modo `reservar` o `vincular`. Ambos modos usan ASP.NET Identity y el bloqueo de correo normalizado. La reserva crea una identidad sin contraseña, confirmación de correo, roles ni pertenencia. La vinculación agrega únicamente la pertenencia de revisión; ante una pertenencia incompatible o un permiso revocado el comando se detiene.

**Antes de vincular**, confirmar que todas las instancias activas de API aplican el guardia de revisor dedicado. Una versión anterior interpretaría la pertenencia como acceso operativo. Verificar la base y empresa de destino y ejecutar el modo `vincular` con la autorización correspondiente. Para una identidad nueva, el primer ingreso con un código OTP válido confirma el correo. El comando de provisión no envía correos; la solicitud de código sucede desde el inicio de sesión.

La reversión de la migración se detiene si quedan pertenencias dedicadas, para evitar convertirlas en operativas al retirar la columna.
