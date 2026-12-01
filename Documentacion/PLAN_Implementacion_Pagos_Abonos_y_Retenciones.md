# Plan de pagos, abonos y retenciones

El MVP debe permitir consultar cuánto queda por cobrar por cada DTE de venta, registrar y corregir cobros, aplicar las retenciones de renta que el usuario seleccione y ajustar el saldo con notas de crédito. El diseño reutiliza los documentos, las condiciones de pago y el catálogo CAT-017 existentes. Añade movimientos operativos auditados y calcula el saldo a partir de esos movimientos.

**Plan aprobado el 30 de noviembre de 2026.**

## Alcance

- Registrar, consultar, modificar y anular pagos totales y abonos parciales para facturas y comprobantes de crédito fiscal de contado y al crédito. La condición de contado por sí sola no acredita un cobro.
- Aplicar el 10 % a las ventas gravadas de cada ítem seleccionado manualmente. Registrar la retención inicial junto con un cobro, conservar el cálculo por ítem y mantener las retenciones separadas de los ingresos.
- Aplicar y retirar con auditoría notas de crédito importadas con un único comprobante de crédito fiscal (CCF) relacionado, con trazabilidad del DTE de origen.
- Consultar total a pagar, retención, total abonado, notas de crédito aplicadas, saldo, fecha del último pago, condición, vencimiento y estado financiero.
- Integrar resumen, historial y registro en el detalle de la venta. Mantener la consulta paginada y registrar los cambios con auditoría.
- Administrar formas de pago CAT-017 e instituciones bancarias desde Configuraciones. Conservar los códigos como texto y pedir la descripción del medio al seleccionar el código 99.
- Quedan fuera del MVP la conciliación bancaria, los intereses por mora, los anticipos, los saldos a favor, la contabilidad general, la emisión de documentos de retención y las integraciones bancarias.

## Diagnóstico del repositorio

El importador conserva el total a pagar, la retención fiscal declarada y la venta gravada de cada ítem. También guarda en `DocumentoPago` los pagos declarados en el JSON. El diseño de condiciones de pago ya prevé una relación 1:N entre el documento y los futuros cobros del módulo. [Importación del DTE](../Backend/TributoSV.Application/Documents/DteNormalizer.cs) · [Diseño de condiciones de pago](Condiciones-Pago/01-ANALISIS-Y-DISENO.md)

| Área | Implementación actual que se reutiliza | Trabajo que falta |
| --- | --- | --- |
| Documentos y condiciones | `Documento`, `DocumentoItem` y `DocumentoCondicionPago`. La condición admite históricos sin asignar y el vencimiento es una fecha de calendario. [Servicio de documentos](../Backend/TributoSV.Application/Documents/DocumentService.cs) · [Configuración de condición](../Backend/TributoSV.Infrastructure/Persistence/Configurations/CondicionPagoConfiguration.cs) | Movimientos de cobro, retenciones seleccionadas, auditoría y lectura financiera. El detalle actual emite el número de ítem sin su identificador persistido. |
| Notas de crédito | El importador admite DTE de tipo 05 versión 4 y conserva `documentoRelacionado`, el número del documento relacionado de cada ítem y `resumen.totalPagar`. [Validación](../Backend/TributoSV.Application/Documents/DteValidation.cs) · [Normalización](../Backend/TributoSV.Application/Documents/DteNormalizer.cs) · [Vista PDF](../src/infrastructure/pdf/templates.tsx) | `DocumentoRelacionado` conserva una referencia fiscal y su FK apunta al DTE que la declara. Resolver el CCF de destino, guardar una aplicación auditable y protegerla de duplicados. [Entidad de referencia fiscal](../Backend/TributoSV.Domain/Entities/DocumentoRelacionado.cs) |
| API e integridad | ASP.NET Core, FluentValidation, EF Core con Npgsql y endpoints autenticados bajo `/api/dte`. El servicio filtra por propietario y pagina y proyecta en base de datos. [Controlador](../Backend/TributoSV.Api/Controllers/DocumentosController.cs) · [Servicio](../Backend/TributoSV.Application/Documents/DocumentService.cs) · [Configuración de persistencia](../Backend/TributoSV.Infrastructure/DependencyInjection.cs) | Validación de saldo bajo concurrencia y protección del historial frente al borrado físico del DTE. `EstadoDocumento` describe la validación del DTE. Los indicadores de cobro se calculan en una proyección financiera propia. [Estado actual](../Backend/TributoSV.Domain/Enums/EstadoDocumento.cs) |
| Formas de pago | `FormaPago` ya tiene ID, código textual único, nombre, vigencia y activo. Los 12 códigos y nombres del archivo CAT-017 coinciden con la semilla del repositorio. [Entidad](../Backend/TributoSV.Domain/Entities/Catalogos.cs) · [Semilla](../Backend/seed/catalogs.json#L2086) | La importación de catálogos puede cambiar nombres y altas. Hace falta proteger las formas oficiales por todas las vías de escritura y administrar bancos y disponibilidad para nuevos cobros. |
| Interfaz | `DteRegistrados` abre el detalle a partir de `/json` y presenta `DocumentSummary` y `PaymentTermsCard`. `App` ya contiene la navegación de módulos. [Detalle de venta](../src/presentation/documents/screens/DteRegistrados.tsx) · [Navegación](../src/app/App.tsx) | Carga bajo demanda de resumen, historial e ítems con identificadores persistidos. Hace falta una pantalla de Configuraciones y formularios financieros. |
| Componentes y sesión | `FormDialog` maneja foco y espera de guardado. `Field`, `Button` y `Pagination` sirven de base. El cliente HTTP autentica y puede reintentar tras renovar la sesión. SweetAlert2 ya se usa en la sesión. [Diálogo](../src/presentation/ui/FormDialog.tsx) · [Cliente HTTP](../src/infrastructure/http/client.ts) · [SweetAlert2](../src/presentation/auth/SessionExpiryDialog.ts) | Controles de importe y fecha/hora, selectores de catálogos y retroalimentación financiera. Compatibilidad entre las confirmaciones y el diálogo prioritario de sesión. |

La captura ilustra una venta al crédito cuyo total a pagar es $275.31. Seleccionar el servicio de $80.00 muestra una retención de $8.00 y un máximo de $267.31 para el cobro. Al confirmar la retención y un primer abono de $100.00 juntos, el saldo pasa a $167.31.

## Saldo de documentos importados

**Saldo pendiente = total a pagar de la venta − cobros válidos del módulo − retención vigente del módulo − notas de crédito aplicadas.** Los importes de `resumen.pagos` se conservan en el DTE para consulta. Una venta histórica sin movimientos del módulo abre con su total a pagar completo, incluso si el JSON declara una forma de pago y un importe. La migración creará la estructura de movimientos sin generar cobros ni aplicaciones de notas automáticamente.

Ejemplo de aceptación. Una venta de $275.31 cuyo DTE declara $100.00 de pago abre con un saldo de $275.31. Al registrar un cobro de $100.00 en el módulo, el saldo baja a $175.31.

### Estados y cálculo propuestos

Calcular los totales y el estado al consultar, a partir de la fórmula de saldo. La fecha del último pago es la máxima fecha efectiva de los cobros válidos. Una retención o una nota de crédito puede llevar la cuenta a cero sin cambiar la fecha del último cobro.

| Estado o indicador | Regla |
| --- | --- |
| Pendiente | Saldo mayor que cero y sin cobros válidos. La retención y las notas de crédito pueden reducir el saldo de una cuenta pendiente. |
| Parcialmente pagado | Saldo mayor que cero y con al menos un cobro válido. |
| Liquidado | Saldo igual a cero, cualquiera sea la combinación de movimientos válidos. Una venta cuyo total a pagar es cero también abre liquidada. |
| Vencido | Indicador adicional cuando el documento es al crédito, tiene saldo positivo y su fecha de vencimiento es anterior a la fecha de negocio en El Salvador. Puede acompañar a Pendiente o Parcialmente pagado. |

**Condición obligatoria antes del primer cobro.** Para una venta histórica sin condición, mostrar el saldo, la etiqueta «Condición sin asignar» y la acción «Asignar condición». Reutilizar el registro existente de contado o crédito. Al elegir crédito se exige el vencimiento según las reglas actuales. Al elegir contado, el vencimiento queda vacío. Habilitar el registro de cobros después de guardar la condición. Mientras esté pendiente, el indicador «Vencido» queda desactivado. [Asignación actual de condición de pago](../Backend/TributoSV.Application/Documents/DocumentService.cs)

## Corrección de retenciones

**Alta junto con un cobro.** Aplicar una retención inicial o volver a aplicarla después de retirarla exige un nuevo cobro positivo. Guardar ambos en una sola transacción. La vista previa permite consultar el cálculo antes de guardar. Si la selección agota el saldo disponible, informar que el alta exige un cobro y mantener el saldo y el historial sin cambios.

**Regla acordada.** Se puede corregir o retirar la selección de retención aunque la venta ya tenga cobros o esté liquidada. La corrección conserva los cobros y registra el motivo, el usuario, la fecha y los valores anteriores y nuevos. Se muestra el saldo resultante antes de confirmar. Si queda un saldo positivo, la cuenta se reabre. Si los cobros vigentes, las notas de crédito aplicadas y la retención propuesta superan el total a pagar, se rechaza la corrección.

| Venta de $275.31 con $267.31 cobrados | Retención vigente después del intento | Saldo | Resultado |
| --- | ---: | ---: | --- |
| Mantener la retención de $8.00 | $8.00 | $0.00 | Continúa liquidada. |
| Retirar la retención | $0.00 | $8.00 | La cuenta se reabre. |
| Intentar aumentar la retención a $10.00 | $8.00 | $0.00 | El cambio se rechaza porque excedería la obligación en $2.00. |

Validar el cambio en la misma transacción que registra su auditoría. Las altas y ediciones de cobros, los ajustes por nota de crédito y las correcciones de retención deben serializarse por documento para que cada operación compruebe el saldo vigente. El detalle actual expone el número de ítem, por lo que la selección deberá recibir también el identificador persistido y validarlo contra la venta. [Servicio de documentos](../Backend/TributoSV.Application/Documents/DocumentService.cs) · [Configuración de ítems](../Backend/TributoSV.Infrastructure/Persistence/Configurations/DetalleConfiguration.cs)

## Aplicación de notas de crédito

**Alcance acordado.** El módulo permite aplicar una nota de crédito importada si identifica un único CCF relacionado. El ajuste tiene su propio importe e historial y deja intactos los cobros y los DTE.

La especificación para la nota de crédito electrónica prevé referencias a comprobantes de crédito fiscal (03) o comprobantes de retención (07). El destino disponible en el importador actual es el CCF. La nota puede referenciar varios documentos del mismo tipo y cada ítem identifica su documento relacionado. Una referencia electrónica identifica el código de generación. El sistema conserva los datos de referencia para los demás casos y puede informar por qué una nota está pendiente de aplicar. [Hacienda, tipos y número de documento relacionado](https://escpsv.com/wp-content/uploads/2026/10/normativa-dte.pdf#page=103) · [Hacienda, referencia por ítem](https://escpsv.com/wp-content/uploads/2026/10/normativa-dte.pdf#page=62) · [Manual funcional, ejemplo con varios CCF](https://escpsv.com/wp-content/uploads/2026/10/dte-manual-funcional.pdf#page=40) · [Plantillas admitidas](../Backend/TributoSV.Application/Documents/DteValidation.cs)

### Flujo propuesto

1. Comprobar que el encabezado declara exactamente una referencia antes de buscar el destino. Al abrir el CCF o la nota, ofrecer la aplicación si esa referencia de generación electrónica (código 2) identifica el CCF por código de generación. Comparar el UUID completo sin distinguir mayúsculas. Validar propiedad de los dos DTE, tipo, fecha del CCF declarado, ambiente, moneda, emisor y receptor compatibles. Exigir que las referencias por ítem coincidan con la del encabezado. Un destino ausente, ajeno, físico o ambiguo deja la nota sin aplicar. Mostrar un estado genérico para destinos que el usuario no pueda consultar.
2. Mostrar el total a pagar de la nota y el saldo del CCF antes y después. Si el dato original es un importe válido y positivo expresado en centavos, usar ese importe completo. El backend obtiene el valor del DTE y valida su consistencia con la proyección normalizada. La nota comparte la moneda de la venta. La interfaz muestra el importe como ajuste por nota de crédito y lo distingue de cobros y retenciones. [Hacienda, fórmula de total a pagar de la nota](https://escpsv.com/wp-content/uploads/2026/10/normativa-dte.pdf#page=120)
3. Confirmar una sola vez y aplicar el importe completo. Si supera el saldo, conservar la nota pendiente y explicar el excedente. La aplicación parcial dejaría un remanente fuera del alcance del MVP. Si la venta tiene retenciones vigentes, el saldo ya las descuenta. Si corresponde corregir la retención, usar su flujo auditado y volver a evaluar el saldo.

Una nota de $25.00 aplicada a un CCF con $100.00 pendientes deja $75.00. Si el CCF tiene $20.00 pendientes, la propuesta deja el saldo en $20.00 e informa que la nota supera el saldo en $5.00.

### Retiro de una aplicación

**Regla acordada.** El propietario puede retirar una nota aplicada con un motivo obligatorio. La vista previa muestra la nota, el importe del ajuste y el saldo al retirarlo. Confirmar guarda el estado «Retirada» y la auditoría con actor, instante y motivo. El saldo recupera el importe aplicado y la cuenta se reabre si queda importe pendiente. Los cobros, la retención y los DTE conservan sus datos.

El historial conserva las aplicaciones y retiros. La nota queda disponible para una nueva aplicación al mismo CCF, previa validación de referencias y saldo. Por ejemplo, retirar la aplicación de $25.00 que dejaba $75.00 pendientes devuelve el saldo a $100.00.

### Notas con varios CCF relacionados

La nota queda disponible para consulta con el estado «Pendiente de aplicación» y el motivo «La nota relaciona más de un CCF». La API también rechaza la aplicación parcial y cualquier intento de asignar la nota a uno de sus CCF. La aplicación a varios comprobantes se difiere porque requiere conciliar el importe por destino con el total de la nota.

## Anulación de cobros

**Regla acordada.** El MVP permite anular un cobro con auditoría. La acción cubre, por ejemplo, un cobro registrado dos veces como operaciones distintas. La idempotencia cubre los reintentos de una misma operación.

Desde «Anular cobro» en el historial, el usuario confirma el movimiento, indica el motivo y revisa el saldo resultante. El sistema conserva el importe original y marca el movimiento como «Anulado». Registra el motivo, el actor y el instante, recalcula el último pago entre los cobros vigentes y excluye el importe anulado de la suma de cobros. Si era el último cobro válido, la fecha del último pago queda vacía. La retención y las notas siguen vinculadas a la venta, con sus propios flujos de corrección.

| Ejemplo | Cobros vigentes | Saldo |
| --- | ---: | ---: |
| Venta de $275.31 con dos registros de $100.00 para el mismo cobro | $200.00 | $75.31 |
| Una vez anulado el registro duplicado | $100.00 | $175.31 |

La anulación usa el mismo permiso de propietario, bloqueo, revisión e idempotencia que la edición de cobros. Un movimiento anulado queda disponible para consulta. Cualquier cobro posterior se registra como un movimiento nuevo con sus propios datos.

## Retención fiscal declarada y base de cálculo

**Regla acordada.** Si un DTE histórico declara un `reteRenta` positivo, el módulo muestra ese importe como dato fiscal y toma `TotalPagar` como saldo base. El propietario del documento puede aplicar una retención adicional después de revisar y documentar por qué corresponde a un importe distinto. Los cobros siguen disponibles y descuentan el saldo por el flujo habitual.

La especificación anterior de Hacienda incorpora la retención fiscal al calcular el total a pagar de facturas y comprobantes de crédito fiscal. La versión 2.0 elimina ese campo para esos tipos. Un DTE histórico con $8.00 de retención fiscal y $267.31 de total a pagar abre con $267.31. Una retención adicional revisada de $5.00 y un cobro de $100.00 guardados juntos dejan $162.31 pendientes. [Hacienda, campo 146 de la especificación anterior](https://www.transparenciafiscal.gob.sv/downloads/pdf/700-DGII-MN-2023-002.pdf#page=104) · [Hacienda, campo 153 y anexo de modificaciones de la versión 2.0](https://escpsv.com/wp-content/uploads/2026/10/normativa-dte.pdf)

La revisión muestra el importe fiscal, los ítems seleccionados, sus bases, el cálculo al 10 % y el saldo resultante. El propietario confirma la selección y escribe qué importe adicional se retuvo y cómo comprobó que es distinto. El campo fiscal contiene un monto de resumen, de modo que esa comprobación corresponde al propietario. El backend valida la propiedad del documento, la confirmación de la revisión, la justificación, los ítems, el cálculo, la revisión financiera y el saldo. Guardar en una sola operación la retención y su auditoría, con el usuario autenticado, la fecha, la justificación, el importe fiscal observado y el detalle adicional. Si cambia la selección, el propietario debe revisar y justificar el nuevo cálculo. El retiro completo usa el motivo del flujo de corrección.

### Base de retención sin IVA

**Regla acordada.** Para un CCF, usar la venta gravada del ítem. Para una factura electrónica, usar la venta gravada menos el IVA del ítem. La retención solo admite ítems con base positiva verificable. En una factura, un IVA ausente, ilegible o incompatible con el importe gravado deja el ítem fuera de la selección. El cobro puede continuar con los demás ítems elegibles o sin retención. [Hacienda, campo 94](https://www.transparenciafiscal.gob.sv/downloads/pdf/700-DGII-MN-2023-002.pdf#page=56) · [Normalización de ítems](../Backend/TributoSV.Application/Documents/DteNormalizer.cs)

Leer los decimales del JSON conservado al preparar la retención y asociar cada línea por el orden persistido del ítem, validado dentro del documento. La proyección normalizada guarda `VentaGravada` con dos decimales e `IvaItem` con cuatro. Pueden perder precisión antes del cálculo. Mostrar por qué se deshabilitó cada ítem y rechazar en el backend cualquier selección que lo incluya. [Precisión de ítems](../Backend/TributoSV.Infrastructure/Persistence/Configurations/DetalleConfiguration.cs)

## Modelo de datos propuesto

Reutilizar `Documento` como raíz de los movimientos de la venta. Un solo tipo `CobroDocumento` representa pagos totales y parciales. El importe de un movimiento frente al saldo disponible determina si liquida la cuenta.

| Entidad | Campos y restricciones relevantes |
| --- | --- |
| `Documento` y `DocumentoItem` existentes | Mantener sus claves y valores fiscales. Añadir una revisión financiera inicializada en cero al documento. Usar las claves de los ítems para identificar selecciones sin ambigüedad. |
| `CobroDocumento` | PK numérica, FK obligatoria a documento y a `FormaPago`, FK opcional a institución bancaria, importe decimal positivo con dos decimales, instante efectivo UTC, zona IANA y desfase de captura, referencia, detalle de medio para el código 99, comentario, auditoría de creación y actualización y estado vigente o anulado. La auditoría financiera registra actor, instante y motivo de la anulación. |
| `FormaPago` existente | Reutilizar PK, código textual y nombre. La FK conserva el vínculo de cada cobro con el catálogo. |
| `InstitucionBancaria` | PK numérica, nombre, nombre normalizado único, activo y auditoría. Guardar su clave en los cobros. |
| `RetencionDocumento` | PK numérica y FK a documento con restricción única. Una retención vigente por venta. Un retiro deja la cabecera y su auditoría, con estado inactivo y sin detalles vigentes. Una nueva aplicación reactiva la cabecera al guardar el nuevo cobro. |
| `RetencionDocumentoItem` | FK a retención y a ítem, PK compuesta por ambas. Mantener base decimal, tasa e importe por ítem. Garantizar que retención e ítem pertenecen al mismo documento, preferiblemente con FKs compuestas que incluyan el documento. |
| `AplicacionNotaCredito` | PK numérica, FK restrictiva y única al DTE 05 de origen y FK restrictiva al CCF 03 de destino. Importe positivo, moneda, estado, autor e instante de aplicación y retiro. Tras el retiro, la fila se reutiliza para el mismo CCF y cada versión queda en auditoría. |
| `AuditoriaFinanciera` | Registro de solo inserción con documento, operación, usuario, instante UTC, motivo en correcciones, valores anteriores y nuevos, revisión resultante, clave de idempotencia y huella de la petición. Los cambios de retención incluyen las bases, la tasa y el importe por ítem. Los ajustes incluyen ambos DTE y el importe aplicado. |

```mermaid
erDiagram
    DOCUMENTO ||..o| DOCUMENTO_CONDICION_PAGO : tiene
    DOCUMENTO ||..o{ DOCUMENTO_ITEM : contiene
    DOCUMENTO ||..o{ DOCUMENTO_PAGO : declara_en_el_DTE
    DOCUMENTO ||..o{ DOCUMENTO_RELACIONADO : declara_referencia_fiscal
    DOCUMENTO ||..o{ COBRO_DOCUMENTO : recibe
    FORMA_PAGO ||..o{ COBRO_DOCUMENTO : identifica_medio
    INSTITUCION_BANCARIA |o..o{ COBRO_DOCUMENTO : identifica_banco
    DOCUMENTO ||..o| RETENCION_DOCUMENTO : aplica
    RETENCION_DOCUMENTO ||--o{ RETENCION_DOCUMENTO_ITEM : detalla
    DOCUMENTO_ITEM ||--o| RETENCION_DOCUMENTO_ITEM : se_selecciona
    DOCUMENTO ||..o| APLICACION_NOTA_CREDITO : origina_como_nota
    DOCUMENTO ||..o{ APLICACION_NOTA_CREDITO : recibe_como_CCF
    DOCUMENTO ||..o{ AUDITORIA_FINANCIERA : conserva
```

Usar `numeric(18,2)` para cobros e importes aplicados y `numeric(19,8)` para conservar la base de cálculo por ítem. Guardar una tasa decimal del 10 %. La propuesta calcula y redondea cada línea al centavo más cercano, con los empates hacia arriba para montos positivos. El total es la suma exacta de esas líneas. El backend comprueba los datos de origen y calcula la retención. La vista previa usa el mismo resultado del backend.

Una nota puede tener una aplicación a su CCF relacionado. Un CCF puede recibir varias notas distintas mientras su saldo admita los importes.

Proteger con FKs restrictivas los documentos con historial y los catálogos usados. Indexar el historial por documento, fecha efectiva e ID para paginar de forma estable, la auditoría por documento y revisión, las aplicaciones por CCF y estado y las FKs de catálogo. La auditoría tendrá una clave única por documento y clave de idempotencia.

## Flujos y experiencia de usuario

1. **Consultar una venta.** En «DTE Registrados», mostrar junto a la condición una tarjeta con saldo destacado, total a pagar, retención del módulo, importe abonado, total de notas aplicadas, último pago, estado y vencimiento cuando corresponda. Cargar «Cobros» por página y presentar el detalle de retención y las notas de crédito en secciones propias. Si la condición está pendiente, dirigir al formulario de asignación y actualizar el resumen al guardar.
2. **Registrar un cobro.** Mostrar el saldo disponible. Si hay una retención vigente, presentar su importe. En una venta sin retención aplicable registrada, preguntar «¿Esta venta está sujeta a retención de renta?». Con «Sí», abrir un diálogo con número, descripción, cantidad, venta gravada, base sin IVA cuando difiera, porcentaje, importe y casilla por ítem. Mostrar el acumulado y devolver la selección al formulario.
3. **Confirmar.** Capturar forma de pago, banco si aplica, fecha y hora editables, referencia, importe y comentario opcional. Mostrar saldo anterior, retención aplicada en la operación, monto del cobro y saldo resultante. Confirmar y guardar el cobro con cualquier retención nueva en la misma transacción. Cancelar descarta el borrador.
4. **Editar un cobro.** Abrir el mismo formulario con los datos existentes. El máximo editable es el saldo pendiente más el importe original del cobro. Permitir reducir un cobro de una venta liquidada y actualizar el estado. Guardar la auditoría de cualquier cambio de datos.
5. **Anular un cobro.** Ofrecer la acción en movimientos vigentes. Pedir motivo, mostrar el importe y el saldo resultante y solicitar confirmación explícita. Al terminar, refrescar saldo, último pago e historial. Mostrar los movimientos anulados con su importe, estado y detalle de auditoría.
6. **Corregir la retención.** Acceder desde el detalle de retención, revisar la selección o retirarla, pedir el motivo y mostrar el saldo después de la corrección. Confirmar el cambio y refrescar estado e historial. El registro de un cobro posterior usa la retención vigente sin volver a aplicarla.
7. **Aplicar una nota de crédito.** Desde «Notas de crédito» en el CCF, ver notas candidatas y aplicadas. Desde el detalle de la nota, ver la referencia y el estado de su aplicación. Presentar la vista previa con identificación de ambos DTE, importe aplicable y saldos. Confirmar mediante «Aplicar nota de crédito» y refrescar el resumen y el historial. Una nota pendiente muestra el motivo aplicable sin exponer documentos ajenos.
8. **Retirar la aplicación.** Presentar «Retirar aplicación» en una nota vigente. Solicitar motivo y confirmar el importe que se restituirá al saldo. Refrescar el resumen y el historial de la venta, así como el estado en el detalle de la nota.

El formulario de cobro siempre requiere un importe positivo. El detalle de retención permite corregir o retirar una retención vigente mediante su flujo auditado. La edición de cobros conserva el documento original asociado.

Cuando el DTE declara una retención fiscal positiva, mostrarla junto al total a pagar. Una nueva selección abre el paso «Revisar retención adicional». Mostrar los dos importes e incluir un campo obligatorio de justificación. El propietario confirma la revisión y el servidor aplica el ajuste inicial cuando guarda el cobro. Los cambios de una retención vigente se confirman desde la corrección.

Reutilizar el diálogo accesible, el patrón de campos y botones, los formateadores y la paginación. Compartir entre alta y edición los selectores, el control de fecha y hora, el campo monetario y las reglas de formulario. Para el historial, mostrar fecha y hora, forma, banco cuando aplique, referencia, importe, comentario y estado. Ofrecer «Editar» y «Anular» en los cobros vigentes.

Centralizar las confirmaciones, advertencias, errores y resultados en un adaptador de SweetAlert2 con texto a la izquierda, icono a la derecha y disposición móvil sin desplazamiento horizontal. Usar verde para confirmación, azul para información, ámbar para advertencias y rojo para errores y acciones destructivas confirmadas. Mantener el color primario para la acción principal y un estilo neutro para la secundaria. Acompañar el color con texto e iconos, conservar contraste y mostrar las validaciones de campos junto a sus controles.

Los mensajes indican qué ocurrió y qué corregir cuando aplica. Algunos ejemplos son los siguientes.

- «Registrar pago de $100.00» y «Cancelar».
- «Registraste un pago de $100.00. El saldo pendiente es $167.31».
- «El saldo cambió a $67.31. Revisa el importe y vuelve a confirmar».
- «Al retirar esta retención quedarán $8.00 pendientes».
- «Al anular este cobro quedarán $175.31 pendientes».
- «Al retirar la aplicación de esta nota quedarán $100.00 pendientes».
- «Asigna la condición de pago para registrar el primer cobro».

## Configuraciones y reglas por forma de pago

Añadir «Configuraciones» a la navegación principal. La propuesta permite a administradores consultar y activar o desactivar las formas CAT-017. El código y la denominación se protegen en la pantalla y en el servidor. Usar una actualización controlada de la semilla oficial para añadir códigos o actualizar sus denominaciones, preservando las claves existentes. Validar las importaciones de `formas_pago` contra esa versión y exigir una acción explícita para desactivar. El importador actual puede cambiar nombres, añadir códigos y desactivar entradas omitidas. Una forma inactiva sigue visible en el historial y se admite al editar un movimiento si la forma permanece igual. [Servicio de catálogos](../Backend/TributoSV.Application/Catalogos/CatalogoService.cs) · [Controlador de catálogos](../Backend/TributoSV.Api/Controllers/CatalogosController.cs)

Instituciones bancarias tendrá consulta, alta, edición, activación, desactivación y eliminación si la institución carece de referencias. Usar la FK como protección definitiva y devolver un mensaje de conflicto si está en uso. Los usuarios que registran cobros podrán consultar catálogos activos. El backend autoriza las operaciones de mantenimiento mediante el rol `Admin` existente.

**Matriz acordada.** La referencia identifica la transacción o el comprobante. Para tarjetas, capturar la referencia de la operación. La API publica las reglas por código en el catálogo de formas para cobros. El formulario las usa para mostrar y validar campos, y el backend aplica las mismas reglas al guardar.

| Código | Forma de pago | Banco | Referencia |
| --- | --- | --- | --- |
| 01 | Billetes y monedas | No aplica | Opcional |
| 02 | Tarjeta Débito | Opcional | Obligatoria |
| 03 | Tarjeta Crédito | Opcional | Obligatoria |
| 04 | Cheque | Obligatorio | Obligatoria |
| 05 | Transferencia-Depósito Bancario | Obligatorio | Obligatoria |
| 08 | Dinero electrónico | Opcional | Obligatoria |
| 09 | Monedero electrónico | Opcional | Obligatoria |
| 11 | Bitcoin | No aplica | Obligatoria |
| 12 | Otras Criptomonedas | No aplica | Obligatoria |
| 13 | Cuentas por pagar del receptor | No aplica | Obligatoria |
| 14 | Giro bancario | Obligatorio | Obligatoria |
| 99 | Otros (se debe indicar el medio de pago) | Opcional | Opcional |

La descripción del medio es obligatoria para «99» y el formulario la solicita al seleccionarlo. Normalizar espacios y validar las referencias y descripciones obligatorias en alta y edición. Cuando el banco no aplique, ocultar el selector y exigir valor nulo en el backend. Si una forma exige banco y todavía no hay instituciones activas, explicar que un administrador debe habilitar una en Configuraciones. Un banco inactivo puede seguir asociado al cobro existente si el vínculo queda intacto y las reglas de la forma elegida lo admiten. El código «13» identifica una compensación cuyo importe se descuenta del saldo.

## Cambios técnicos propuestos

### Backend

- Incorporar un servicio de cuentas por cobrar en Application, con DTOs y validadores registrados por el mecanismo existente. Mantener las operaciones ligadas al documento y comprobar su propietario antes de leer o escribir cada recurso. Usar `404` para documentos ajenos y `403` para mantenimiento sin permiso.
- En el alta de cobros, comprobar dentro de la transacción que la venta tiene una condición asignada. Si falta, devolver un error identificable para abrir el flujo existente `POST /api/dte/{id}/condicion-pago`. Mantener disponible la consulta del resumen. Esta exigencia pertenece al registro de cobros. Las aplicaciones de notas siguen las reglas de sus referencias y del saldo.
- Añadir lecturas y escrituras bajo `/api/dte/{id}`. Se propone `GET /cobros/resumen`, `GET /cobros` paginado, `POST /cobros`, `PUT /cobros/{cobroId}`, `POST /cobros/{cobroId}/anulacion`, `GET /retencion`, `POST /retencion/previsualizacion` y `PUT /retencion`. Reservar `PUT /retencion` para corregir o retirar una retención vigente, con selección vacía al retirar. El alta de cobro es la única escritura que acepta una selección inicial o una reactivación. La vista previa solo calcula. Reutilizar el acceso al JSON original e incluir los IDs de los ítems en la lectura de retención.
- Exigir motivo para anular y aceptar la escritura solo en estado vigente. Si se reintenta con la misma clave y datos, devolver el resultado original. Un intento distinto sobre un cobro anulado devuelve conflicto, al igual que un intento de editarlo. Excluir los anulados de los agregados de importe y última fecha. Incluirlos en el historial junto a la auditoría de anulación.
- Si `ReteRenta` es positivo, exigir confirmación del propietario y justificación al aplicar o cambiar los ítems de una retención del módulo. Tomar el actor de la sesión y verificar que la confirmación corresponde a la selección y revisión financiera recibidas. Guardar la retención y su auditoría en una sola transacción.
- Para notas, se proponen `GET /api/dte/{id}/notas-credito` para consultar candidatos e historial desde el CCF, `GET /api/dte/{notaId}/aplicacion` para consultar elegibilidad y destino desde el DTE 05 y `PUT /api/dte/{notaId}/aplicacion` con la acción explícita de aplicar o retirar. Al aplicar, resolver el destino con los datos fiscales persistidos y calcular el importe en el servidor. Al retirar, usar la aplicación vigente, comprobar el motivo y conservar ambos vínculos. En ambos casos, verificar propiedad y revisión de la venta y guardar la auditoría en la misma transacción.
- Aplicar un bloqueo de fila del documento por propietario en una transacción PostgreSQL. Una aplicación de nota toma los bloqueos del DTE 05 y de su CCF en orden ascendente por ID antes de leer los acumulados. Tras tomar los bloqueos, verificar primero si la clave de idempotencia ya se aplicó, después la revisión financiera esperada y luego los importes y las referencias. Ante una petición idéntica con la misma clave, devolver el resultado de la operación aplicada sin repetirla. Si cambia su contenido o la revisión ya no coincide, devolver un conflicto. Para cambiar un monto, excluir del acumulado el valor previo del movimiento editado. Confirmar entidad, detalle, auditoría y nueva revisión en un solo commit.
- Proteger el borrado de DTE con historial financiero, incluidas la nota y el CCF después de retirar una aplicación. El borrado comprueba el historial bajo el mismo bloqueo y la FK restrictiva lo respalda. Reutilizar el formato de errores de la API e incluir un código de conflicto distinguible para que la SPA pueda recargar el saldo. [Borrado y consulta actuales](../Backend/TributoSV.Application/Documents/DocumentService.cs) · [Formato de errores](../Backend/TributoSV.Api/Middleware/ExceptionHandlingMiddleware.cs)
- Agregar endpoints de mantenimiento para bancos y activación de formas de pago dentro del área de catálogos. Exponer al formulario la matriz acordada junto a cada forma habilitada para cobros. En escrituras, validar la forma, la matriz, la institución admitida, el importe mayor que cero con hasta dos decimales, los ítems propios y únicos, la base comprobable y la revisión vigente. Tomar usuario y fecha de auditoría del servidor. Limitar campos libres y excluir JSON, referencias y comentarios de los registros técnicos.

### Frontend

- Extender el cliente autenticado y `DteRegistrados`. Cargar el resumen al abrir el detalle y solicitar cada historial al entrar en su sección. Cargar líneas elegibles al gestionar retención y referencias y saldos al gestionar una nota. Al cambiar la forma de pago, aplicar su matriz, limpiar campos que ya no correspondan y validar los campos ahora obligatorios. Cancelar o ignorar respuestas de una venta ya cerrada. Después de una escritura exitosa, actualizar resumen e historial afectado con la vista del servidor y mantener los filtros del listado.
- Crear un DateTimePicker con fecha y hora local del dispositivo como valor inicial. Enviar la fecha efectiva como ISO 8601 con desfase explícito y la zona IANA de captura. Guardar el instante UTC, el desfase y la zona para conservar la hora registrada y permitir editarla desde otro dispositivo. Si una hora es inexistente por un cambio de horario, pedir otra. Si es ambigua, pedir elegir entre los dos desfases compatibles. La fecha efectiva es independiente de los instantes de auditoría. [Selector de fecha existente](../src/presentation/ui/DatePicker.tsx)
- Mantener una clave por intento de guardado. Conservarla en el reintento de la misma petición, incluido el reintento por renovación de sesión. Generar otra al confirmar una petición modificada. Ante conflicto, refrescar el resumen, conservar lo ingresado y pedir confirmar con el saldo vigente.
- Añadir Configuraciones a `App`, usar las convenciones de permisos de la interfaz y mantener la autorización en el backend. Reutilizar `FormDialog`, `Field`, `Button` y `Pagination` según correspondan. Validar la convivencia de los diálogos de cobros con el aviso de caducidad de sesión.

### Persistencia, migración y rendimiento

- Añadir las entidades, sus configuraciones y `DbSet` al contexto e interfaz existentes. La migración inicial es aditiva, incluye revisión cero, tablas, FKs, índices y restricciones. Revisar los doce códigos y nombres CAT-017 y corregir discrepancias por código conservando claves y estado de activación. Evitar la carga de bancos de ejemplo.
- Verificar la migración en una copia de PostgreSQL con datos históricos y comprobar los totales, condiciones, JSON y filas fiscales antes y después. Programar despliegue de esquema antes de activar las rutas. Si ya hay movimientos, conservar tablas e historial al revertir la aplicación y planificar la recuperación o exportación antes de cualquier reversión destructiva de esquema.
- Mantener la búsqueda, filtros y paginación SQL de `GET /api/dte`. Para una página que muestre saldos, proyectar agregados por documento en SQL y reutilizar esas reglas al filtrar por estado o vencimiento, si se ofrecen esos filtros. Buscar notas candidatas por su referencia exacta, limitadas al propietario, usando un índice sobre tipo, generación y número normalizado en las referencias. Evitar cargar el historial o el JSON por fila. Medir consultas representativas con miles de DTE y múltiples movimientos y revisar sus planes antes de añadir índices adicionales.

## Etapas de implementación propuestas

| Etapa y objetivo | Actividades y entidades o componentes | Archivos existentes relacionados | Dependencia | Resultado y finalización |
| --- | --- | --- | --- | --- |
| 1. Persistencia y catálogos | Añadir cobros, retenciones, aplicaciones de notas, auditoría, revisión y bancos. Reutilizar `FormaPago` y proteger el catálogo oficial. Preparar migración y verificación de datos históricos. | [Contexto](../Backend/TributoSV.Infrastructure/Persistence/AppDbContext.cs) · [Interfaz](../Backend/TributoSV.Application/Common/Interfaces/IAppDbContext.cs) · [Configuración de catálogos](../Backend/TributoSV.Infrastructure/Persistence/Configurations/CatalogoConfigurations.cs) · [Semilla](../Backend/seed/catalogs.json) | Aprobación del modelo y de la administración de catálogos. | El esquema se aplica sobre una copia con datos. Las claves y los JSON se conservan y el saldo de apertura coincide con el total a pagar. |
| 2. Operaciones y lectura financiera | Implementar DTOs, cálculos, bloqueo por documento, idempotencia, auditoría, validación de propietario y protección de borrado. Resolver relaciones DTE 05 a CCF y exponer resumen, historial paginado, datos de catálogos, altas, correcciones y anulación. | [Servicio de documentos](../Backend/TributoSV.Application/Documents/DocumentService.cs) · [Normalizador](../Backend/TributoSV.Application/Documents/DteNormalizer.cs) · [Controlador DTE](../Backend/TributoSV.Api/Controllers/DocumentosController.cs) · [Catálogos](../Backend/TributoSV.Application/Catalogos/CatalogoService.cs) · [Pruebas existentes](../Backend/TributoSV.Tests) | Etapa 1, base de retención y reglas de aplicación de notas. | Las pruebas de API y PostgreSQL verifican saldos, anulación, aislamiento, concurrencia, reversión ante error y reintentos. |
| 3. Pantallas y confirmaciones | Integrar resumen, historial, formulario compartido, confirmación de anulación, selección de retención, DateTimePicker, aplicación de notas y mantenimiento de catálogos. | [Detalle de venta](../src/presentation/documents/screens/DteRegistrados.tsx) · [Cliente DTE](../src/infrastructure/http/dte.ts) · [Navegación](../src/app/App.tsx) · [Diálogo de formularios](../src/presentation/ui/FormDialog.tsx) | Contratos de etapa 2 y matriz de obligatoriedad por forma. | En escritorio y móvil se pueden consultar y ajustar saldos y anular cobros desde el detalle. Un administrador puede gestionar los catálogos. |
| 4. Aceptación y despliegue | Ejecutar CA-01 a CA-20 y los escenarios de notas de crédito, además de regresiones de importación, vencimiento y sesión. Revisar rendimiento y migración. | [Solución .NET](../Backend/TributoSV.slnx) · [Scripts del proyecto](../package.json) · [Pruebas de condición de pago](Condiciones-Pago/03-PRUEBAS-Y-ACEPTACION.md) | Etapas 1 a 3. | Se verifican los criterios con evidencia, se valida en una copia con datos y queda preparado el orden de despliegue y recuperación. |

## Estrategia de pruebas

Combinar pruebas unitarias de cálculo y validación, integración HTTP con PostgreSQL y recorridos de usuario en escritorio y móvil. En concurrencia, usar conexiones y sesiones distintas del mismo propietario. Con otro usuario, verificar que la propiedad del DTE se comprueba incluso si envía una escritura simultánea. Verificar que se mantiene la importación y descarga de DTE, la condición y su vencimiento y la renovación de sesión.

| ID | Prueba y resultado esperado |
| --- | --- |
| CA-01 | Pagar completamente una venta de contado. El saldo queda en cero y se muestra «Liquidado». |
| CA-02 | Pagar completamente una venta a crédito. Saldo cero e indicador «Vencido» desactivado. |
| CA-03 | Registrar $100.00 contra $275.31. Saldo $175.31 y estado «Parcialmente pagado». |
| CA-04 | Registrar $100.00, $100.00 y $75.31 contra $275.31. Se concilian los tres movimientos y el saldo queda en cero. |
| CA-05 | Cobrar en efectivo y transferencia. El historial conserva una fila por operación y sus formas de pago. |
| CA-06 | Seleccionar un servicio de $80.00 en un CCF y su equivalente en una factura con $90.40 gravados y $10.40 de IVA por ítem. Cada caso produce $8.00 de retención. |
| CA-07 | Seleccionar bases de $80.00 y $131.64. Verificar $8.00 y $13.16 por ítem y total $21.16. Comprobar que la base de $79.94999999 se conserva y produce $7.99. |
| CA-08 | Registrar otro abono con una retención existente. Su importe y su auditoría permanecen vinculados a una única retención vigente. |
| CA-09 | Aplicar $8.00 de retención y cobrar $267.31 sobre $275.31 en la misma operación. La cuenta se liquida. Intentar guardar una retención inicial sin cobro y comprobar que el saldo permanece igual. |
| CA-10 | Intentar un centavo sobre el saldo disponible en alta y edición. La operación se rechaza sin alterar el historial. |
| CA-11 | Aumentar y disminuir un abono con otros abonos registrados. El saldo se recalcula y el importe anterior queda en auditoría. |
| CA-12 | Reducir un cobro o retirar la retención en una cuenta liquidada. La cuenta se reabre con el saldo esperado. Intentar una corrección de retención que exceda el total debe fallar. |
| CA-13 | Elegir «99» con descripción vacía o en blanco. El formulario y la API rechazan la operación. |
| CA-14 | Intentar eliminar un banco referenciado. La FK y la API protegen el movimiento. Desactivarlo lo retira del selector para nuevos cobros y conserva su lectura en el historial. |
| CA-15 | Cancelar el registro o la corrección después de la vista previa. Comparar movimientos, selección, revisión y saldo antes y después. |
| CA-16 | Forzar un fallo al persistir auditoría después de preparar cobro y retención. Ninguna parte de la operación queda aplicada. |
| CA-17 | Reenviar la misma petición tras pérdida de respuesta y repetirla en paralelo. Una sola escritura y respuesta de repetición. Cambiar el importe con la misma clave provoca conflicto. |
| CA-18 | Competir por el último saldo con dos cobros y luego con un cobro y un ajuste de retención. Solo se aceptan combinaciones que dejan saldo igual o mayor que cero y respetan la revisión. |
| CA-19 | Abrir un DTE histórico con `resumen.pagos` informado, sin cobros ni condición. El saldo inicial coincide con `TotalPagar` y el historial está vacío. La API rechaza el alta hasta asignar contado o crédito. Comprobar el vencimiento al asignar crédito y el primer cobro después de guardar. |
| CA-20 | Cargar hora del dispositivo, cambiarla, confirmar y reabrir desde otro huso horario. Verificar la hora registrada, el desfase y el orden por instante UTC. |

Sumar pruebas de autorización por documento, rechazo de ítems ajenos o repetidos y borrado de DTE con historial. En una factura con IVA por ítem ausente o incoherente, comprobar que el selector deshabilita el ítem, la API rechaza su inclusión y el cobro puede continuar. Cubrir la coincidencia de los doce nombres y códigos y la protección de la vía de importación existente.

### DTE con retención fiscal previa

- Abrir un DTE de $267.31 con retención fiscal de $8.00. Mostrar ambos importes y verificar que el saldo inicial es $267.31.
- Intentar aplicar $5.00 adicionales con justificación vacía o sin la revisión exigida. Verificar que el saldo y las retenciones vigentes permanecen iguales.
- Confirmar la retención adicional de $5.00 y un cobro de $100.00 con la sesión del propietario. Comprobar saldo de $162.31, retención fiscal intacta y auditoría con usuario, fecha, justificación e ítems. Un cobro posterior mantiene una sola aplicación de $5.00.
- Intentar confirmar desde otra cuenta, incluso con el rol de administrador. Verificar que el DTE ajeno queda protegido y que el saldo permanece intacto.
- Cambiar los ítems de la retención adicional. Exigir una nueva justificación de revisión y rechazar cualquier combinación que exceda el saldo disponible.

### Validación de formas de pago

- Verificar los doce códigos en alta y edición con los valores de banco y referencia que permite la matriz. Probar ausencia de requisitos, campos con espacios y valores enviados directamente a la API cuando el banco no aplique.
- Cambiar de transferencia a efectivo y comprobar que el formulario limpia el banco y conserva la referencia si se dejó informada. Cambiar de efectivo a transferencia y comprobar que exige banco y referencia.
- Registrar una forma con banco opcional sin elegir institución. Para un banco obligatorio, comprobar el mensaje cuando el catálogo carece de instituciones activas.
- Probar «99» con descripción válida y en blanco. Cambiar a otra forma y comprobar que el campo se limpia. Verificar que una tarjeta pide la referencia de la operación.

### Escenarios de anulación de cobros

| Caso | Resultado esperado |
| --- | --- |
| Anular el último cobro por $100.00 de una venta liquidada de $100.00 | Saldo pendiente $100.00 y fecha del último pago vacía. El historial conserva el importe original, el estado anulado, el motivo, el actor y la fecha de anulación. |
| Anular el cobro más reciente de varios movimientos | El último pago pasa a la fecha del siguiente cobro vigente y el saldo se incrementa por el importe anulado. |
| Enviar una anulación sin motivo, con revisión vencida o sobre un cobro ajeno | La petición se rechaza y el movimiento y el saldo permanecen iguales. |
| Reintentar la anulación con la misma clave e intentar editar el cobro anulado | Un solo efecto en saldo e historial. La edición se rechaza. |
| Anular un cobro de una venta con retención y nota aplicadas | El saldo se incrementa únicamente por el cobro anulado. Las otras deducciones siguen vigentes. |

### Escenarios adicionales para notas de crédito

| Caso | Resultado esperado según la propuesta |
| --- | --- |
| CCF de $100.00 y nota de $25.00 con referencia inequívoca | La aplicación reduce el saldo a $75.00, mantiene intacto el total fiscal y agrega $25.00 al total de notas aplicadas. El total de cobros y la fecha del último cobro se conservan. |
| Nota de $25.00 y saldo de $20.00 | La aplicación se rechaza, el saldo sigue en $20.00 y queda visible el motivo. Probar también saldo cero. |
| Referencia ausente, física, ambigua o ajena | La nota queda sin aplicar. El sistema conserva la nota y evita revelar datos de otro propietario. |
| Nota aplicada dos veces o en paralelo con un cobro | El mismo ajuste se contabiliza una vez y las operaciones aceptadas dejan saldo mayor o igual a cero. |
| CCF de $100.00 con nota aplicada de $25.00, retención de $5.00 y cobros de $70.00 | Saldo cero. Un intento de aumentar cobro o retención se rechaza. Retirar la retención reabre con $5.00 pendientes y conserva la nota aplicada. |
| Retirar una nota aplicada | El saldo recupera el importe del ajuste una sola vez, se reabre la cuenta si queda saldo y se conserva el historial de ambas operaciones. Probar retiro sin motivo, reintento con la misma clave, y nueva aplicación válida al mismo CCF. |
| Nota con varios CCF relacionados | La nota se puede consultar con su motivo de pendiente. El intento directo de aplicación se rechaza y se conservan los saldos de todos los CCF. Repetir con un solo CCF importado y otro que aún no se haya importado. |

## Riesgos y dependencias

- **Confundir pagos declarados con cobros.** La migración mantiene el saldo de apertura y la prueba CA-19 usa un JSON que declara una forma de pago y un importe.
- **Duplicar retenciones o aceptar dos cobros contra el mismo saldo.** Validar en transacción con bloqueo del documento, revisión e idempotencia. Probar altas y correcciones que compiten desde conexiones distintas.
- **Aplicar la regla de retención sobre el IVA o sobre una base redondeada antes de tiempo.** Verificar ejemplos reales por tipo y versión y el caso límite de redondeo contra el JSON conservado.
- **Aplicar la misma nota más de una vez o al CCF incorrecto.** Resolver por referencia fiscal exacta, proteger la nota y el CCF con claves y bloqueos, y verificar notas con referencias incompletas, físicas o múltiples.
- **Pérdida de historial por bajas o cambios de catálogo.** Proteger FKs, restringir borrados y mantener una auditoría de correcciones.
- **Fechas inconsistentes entre dispositivos.** Distinguir hora efectiva, instante de auditoría y fecha de vencimiento. Verificar dispositivos en zonas distintas.
- **Dependencias de desarrollo.** Contar con una copia de PostgreSQL, DTE anonimizados o muestras representativas de las versiones admitidas, cuentas de prueba con roles existentes y un navegador de escritorio y móvil.

## Decisiones de implementación aprobadas

La aprobación abarca el alcance, las reglas de negocio, el modelo, las etapas y los criterios de aceptación de este documento.

- Proteger las claves y denominaciones de CAT-017 mediante actualizaciones controladas de la fuente oficial. En Configuraciones se administra su disponibilidad para cobros.
- Aplicar el importe completo de una nota elegible cuando el saldo lo admita. Si lo supera, mantenerla pendiente. El MVP difiere la gestión de remanentes.
- Calcular saldos en el backend, redondear la retención a centavos por ítem y guardar el historial de correcciones. Serializar las escrituras que compiten por el mismo saldo y repetir de forma segura una operación con la misma clave.
