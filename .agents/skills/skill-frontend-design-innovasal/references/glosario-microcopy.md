# Glosario y patrones de microcopy

Detalle de la skill [skill-frontend-design-innovasal](../SKILL.md). Términos y ejemplos tomados de los textos que ya existen en `src/`; no inventes sinónimos. Cuando falte un término, búscalo en la interfaz antes de proponerlo. Significado de negocio: [Reglas](../../../../Documentacion/Reglas-ERP-INNOVASAL.md).

## Términos oficiales

| Término | Uso en la interfaz |
| --- | --- |
| **Cobro** | Pago recibido de un cliente: «Registrar cobro», «Cobro registrado», «Editar cobro». |
| **Abono** | Parte aplicada a un saldo; sección «Abonos y pagos», vacío «Sin abonos registrados». |
| **Anticipo** | Pago previo de un presupuesto: «Registrar anticipo», «Anticipo recibido». No es un abono a un DTE (R-ANT-01). |
| **Saldo** | «Saldo pendiente», «Saldo vencido», «Saldo actual», «Cobros y saldo al corte». |
| **Retención** | «Retención aplicada», «Retención fiscal». |
| **Nota de crédito** | Documento que ajusta el saldo; confírmalo con la regla R-CXC-01. |
| **Pendiente** | Falta por cobrar o pagar: «Pendiente de…». |
| **Por comprobar** | Importe o saldo desconocido: no lo muestres como cero (R-CXP-01). |
| **Sin importe** | Documento de importe cero (R-CXP-01). |
| **Vencido** | Estado con tono propio `vencido`. |

## Botones: verbo + objeto

Usa el verbo del flujo y el objeto concreto: «Registrar cobro», «Registrar proveedor», «Guardar producto», «Guardar compra», «Editar cliente», «Eliminar institución», «Limpiar filtros», «Actualizar», «Imprimir». Evita «Aceptar», «Enviar» o «OK» sueltos. Cancelar es siempre «Cancelar».

## Patrones

- **Confirmación.** Pregunta con el objeto y el botón repite el verbo: «¿Eliminar este documento?» → «Eliminar».
- **Vacío.** Dice qué falta y qué hacer: «Aún no hay presupuestos», «No hay documentos que coincidan con los filtros» (con «Limpiar filtros»).
- **Carga.** Nombra qué carga y termina en puntos suspensivos: «Cargando presupuestos…», «Cargando catálogos…».
- **Éxito.** Objeto + participio, breve: «Venta registrada.», «Compra registrada.», «Cobro registrado».
- **Error.** Qué falló y qué hacer: «No se pudo descargar el PDF. Inténtalo de nuevo.», «No pudimos confirmar el guardado.». Sin detalles técnicos.
- **Duplicado o reintento.** «Esta compra ya está registrada.», «La operación ya estaba guardada.».
