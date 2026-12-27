# Reglas del ERP INNOVASAL · Cuentas por Cobrar

Referencia canónica para preparar y verificar cada actividad. Los documentos de cada módulo aportan contexto y evidencia. Si una decisión aprobada discrepa del código, regístralo en la SPEC y resuélvelo antes de cambiar el comportamiento. Una regla escrita no acredita que esté implementada, probada o aplicada en una base real.

## 1. SPEC y forma de trabajo

- **R-SPEC-01 Roles.** **SOL Alto** analiza el código, contrasta las decisiones y prepara la SPEC. **TERRA Medio** implementa y verifica el alcance autorizado. **Luna Medio** diseña e implementa el frontend y la UX/UI. Acordar el contrato y los archivos de cada participante para evitar ediciones simultáneas. Para interfaz, aplicar la referencia obligatoria de [AGENTS.md](../AGENTS.md).
- **R-SPEC-02 Contenido de la SPEC.** Identifica **ID, objetivo y resultado verificable**, alcance y exclusiones, dependencias y estado actual con fuentes. Define actores y permisos, flujo y reglas numeradas, datos, cardinalidades y restricciones. Incluye contrato API/UX cuando aplique, criterios **Dado / Cuando / Entonces**, regresiones, riesgos, migración y estado de ejecución. Si se pidió un plan, espera la aprobación de la SPEC antes de implementar. Registra la aprobación, los cambios de alcance y la evidencia en la propia SPEC o su hilo, sin duplicar el registro.
- **R-SPEC-03 Reutilizar.** Reutiliza componentes, servicios, catálogos y validaciones del repositorio. Mantén reglas de dominio, persistencia y presentación en sus capas. Adapta la solución al módulo existente, con la menor cantidad de cambios que garantice la integridad. Stack y capas: [Stack.md](Stack.md).
- **R-SPEC-04 Solución suficiente (KISS/YAGNI).** Justifica cada componente, campo o regla nueva con un caso real aprobado. Deja las funciones hipotéticas («por si acaso») fuera del alcance y pide aclaración cuando falte una decisión necesaria para el caso aprobado. Elige la solución suficiente más simple: limita capas, dependencias y variantes a lo indispensable, y conserva los controles de seguridad, integridad y auditoría que exige el caso.
- **R-SPEC-05 Trabajo local.** Preserva cambios ajenos. Trabaja en local y prueba con datos sintéticos en PostgreSQL descartable, verificando host de loopback y nombre de base antes de iniciar la API o ejecutar EF. Finanzas requiere autorización expresa para cualquier migración en ese destino. La publicación y los commits o push también requieren autorización expresa.

## 2. Datos, seguridad e integridad

| ID | Regla | Aplicación |
| --- | --- | --- |
| R-DATOS-01 | **Empresa y permisos** | Resolver empresa desde la cuenta autenticada y su pertenencia autorizada. Aplicar el alcance en servidor a consultas, escrituras, referencias, exportaciones e historial. Una cuenta interna de INNOVASAL, una cuenta legada, un operador de cartera y un revisor dedicado tienen ámbitos distintos. Las rutas directas deben respetar los mismos permisos que el menú. Los traslados de datos históricos requieren una asociación explícita y verificada. |
| R-DATOS-02 | **Seguridad y validación** | Mantener secretos y credenciales fuera del repositorio, los logs, el frontend y las respuestas. Validar datos y permisos en servidor en cada operación. La validación de UI ayuda a corregir la captura. Revisar los avisos de vulnerabilidad de las dependencias relevantes al introducirlas o actualizarlas, con la auditoría habilitada. |
| R-DATOS-03 | **Importes y cantidades** | Usar decimal exacto, con hasta dos decimales para importes monetarios y hasta ocho para costo unitario de inventario. Respetar la precisión de cantidad de cada flujo. Validar escala y rango antes de guardar, rechazar `NaN` e infinito y evitar redondeos silenciosos. En PostgreSQL, comprobar el tipo y las restricciones: una columna `numeric(p,s)` puede redondear en SQL antes de validar. Transportar importes como cadenas decimales cuando el contrato las ofrece y conservar moneda original sin conversiones implícitas. |
| R-DATOS-04 | **Fechas e identificadores** | Usar fecha civil `DateOnly` / `date` / `yyyy-MM-dd` para emisión, vencimiento y caducidad. Guardar instantes de auditoría en UTC y mostrar la hora de El Salvador cuando corresponda. Mantener NIT, DUI, NRC, códigos fiscales, números de control, series y referencias como texto con sus ceros iniciales. Normalizar según la regla de identidad del módulo. `null` representa un dato desconocido o no aplicable según el contrato. |
| R-DATOS-05 | **Relaciones e histórico** | Usar claves, FKs y restricciones que reflejen la cardinalidad y el alcance de empresa. Preferir `ON DELETE RESTRICT` donde haya referencias operativas o históricas. Conservar IDs, autoría y saldos. Cuando un código se use en texto o JSON, revisar sus dependencias antes de permitir borrado. |
| R-DATOS-06 | **Concurrencia y auditoría** | Para escrituras relacionadas, revalidar permisos, revisión y reglas bajo la misma transacción. Usar una restricción única o un bloqueo acorde con la identidad de negocio. Un reintento idéntico no duplica efectos, y una misma clave con contenido distinto provoca conflicto. Guardar cambios y auditoría juntos, con actor, fecha, motivo y valores relevantes cuando aplique. Ante fallo, la operación queda completa o se revierte. |

Referencias. [Acceso de cuenta](../Backend/TributoSV.Infrastructure/Identity/AccesoCuenta.cs) · [Traslado de cartera](Traslado-Cartera-Empresa.md) · [Precisión de ingresos](../Backend/TributoSV.Infrastructure/Persistence/Configurations/IngresoInventarioConfiguration.cs)

## 3. Reglas de negocio por módulo

Lee solo el módulo que toca la actividad. Cada archivo conserva sus reglas con ID y su **Aceptación**.

| Módulo | Archivo | IDs |
| --- | --- | --- |
| Empresas, catálogos y DTE | [empresas-dte.md](Reglas/empresas-dte.md) | R-EMP-01, R-DTE-01 |
| Presupuestos y anticipos | [presupuestos-anticipos.md](Reglas/presupuestos-anticipos.md) | R-PRES-01, R-ANT-01 |
| Cuentas por pagar y por cobrar | [cartera-cxc-cxp.md](Reglas/cartera-cxc-cxp.md) | R-CXP-01, R-CXC-01 |
| Proveedores, compras e inventario | [proveedores-compras-inventario.md](Reglas/proveedores-compras-inventario.md) | R-PROV-01, R-PROD-01, R-COMP-01, R-CORR-01, R-INV-01 |

## 4. Evidencia y cierre de una actividad

1. **R-CIERRE-01 Verificar en el punto de uso.** Probar el recorrido habitual de la UI en escritorio y móvil cuando aplique, además de la API. Cubrir roles, dos empresas, límites, errores que preserven la captura, concurrencia si hay escrituras, persistencia tras recarga y regresiones de los módulos relacionados.
2. **R-CIERRE-02 Separar la evidencia.** Indicar qué se comprobó con la API y PostgreSQL descartable, qué se simuló y qué quedó pendiente. Registrar comando o ruta de prueba, datos sintéticos, resultado y migración exacta. Para migraciones, probar el esquema nuevo y la actualización desde el anterior con datos sintéticos representativos. Distinguir una migración generada de una aplicada.
3. **R-CIERRE-03 Cerrar con criterios cumplidos.** El checklist se actualiza solo con evidencia de los criterios de aceptación y por quien tenga autorización. Un plan, una compilación o una captura aislada acreditan únicamente su propio resultado.

**R-PEND-01 Pendientes por confirmar en sus hitos.** El vínculo efectivo de compra bajo pedido y recepción pertenece a ERP-05-03. ERP-05-04 definirá registro y aplicación de pagos a proveedores, incluidos pagos externos documentados y parciales, sin duplicarlos. Antes de emisión, verificar esquemas oficiales y reglas fiscales aplicables. Confirmar la política de lotes vencidos para facturación antes de implementar su despacho. Estas dependencias no se dan por cerradas por figurar aquí.

Pruebas locales de referencia. [Compras e inventario](../Backend/TributoSV.Tests/ComprasApi.local.mjs) · [Anticipos](../Backend/TributoSV.Tests/AnticipoLocal.mjs) · [Cierre de Cuentas por pagar](../Backend/TributoSV.Tests/CuentasPorPagarCierre.local.mjs)
