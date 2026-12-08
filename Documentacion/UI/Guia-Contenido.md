# Guía de contenido — UI, UX y microcopy

Documento vivo del plan de mejora. Aplica a toda la SPA (React) y a los textos de
los reportes. No hay i18n: los textos viven en los componentes; esta guía es la
referencia para escribirlos y revisarlos.

## Voz y tono

- Segunda persona singular («tú»), presente y voz activa.
- Frases de hasta 20 palabras; una idea por frase.
- Sin jerga técnica innecesaria («se procederá», «el mismo», «a fin de»).
- Errores: qué pasó, cómo resolverlo y, si aplica, qué no cambió.
- Confirmaciones destructivas: nombrar el objeto y la consecuencia; nunca usar la
  consecuencia como título.

## Glosario (un concepto = una palabra)

| Término | Evitar | Definición |
|---|---|---|
| DTE | documento, comprobante, factura | Documento Tributario Electrónico |
| Venta | operación, registro | DTE tipo 01/03 que genera cuenta por cobrar |
| Cobro | pago, abono (como sinónimos) | Dinero recibido; «abono» solo para el importe parcial |
| Cuenta por cobrar | cartera, saldo | Obligación del cliente asociada a una venta |
| Saldo pendiente | saldo, restante | Importe aún no cobrado |
| Condición de pago | condición, modalidad | Contado o Crédito |
| Pendiente de asignación | pendiente, sin asignar, sin condición | Venta histórica sin condición registrada |
| Retención de renta | retención | Retención aplicada sobre ítems |
| Retención fiscal | retención declarada | Retención que consta en el JSON del DTE |
| Nota de crédito | nota | DTE tipo 05 relacionado |
| Forma de pago | método de pago, tipo de pago | Catálogo CAT-017 |
| Institución bancaria | banco | Catálogo de bancos |
| Cliente | receptor (solo en contexto fiscal) | Ficha comercial |
| Representación gráfica | PDF, vista, documento | Representación del DTE (estándar/institucional) |

## Patrones de microcopy

| Patrón | Regla | Ejemplo |
|---|---|---|
| Botón | verbo + objeto, ≤ 3 palabras | «Guardar DTE», «Registrar cobro», «Abrir ficha» |
| Error de campo | qué pasó + cómo corregir | «El importe debe ser mayor que 0 y no superar el saldo disponible.» |
| Error de carga | consecuencia + reintento | «No pudimos cargar los documentos. Revisa tu conexión y reintenta.» |
| Estado vacío | explicar y ofrecer salida | «Aún no hay clientes. Crea el primero con “Nuevo cliente”.» |
| Confirmación | pregunta + consecuencia | «¿Eliminar este documento? Se borrará de forma permanente.» |
| Quitar de una lista | aclarar que no borra del servidor | «¿Quitar este archivo de la lista? No se borra del servidor.» |
| Estado | una sola etiqueta por estado | «Pendiente de asignación», «Parcialmente pagado» |
| Enlace | verbo + destino | «Ver datos completos», «Cómo se calcula» |

## Reglas de longitud y formato

- Títulos de página: 2–4 palabras. Descripción: una frase, ≤ 90 caracteres.
- Etiquetas de campo: 1–4 palabras; sin dos puntos.
- Mensajes de error: ≤ 140 caracteres; si hace falta más, usar una lista.
- Fechas: `dd/mm/aaaa` en listados; fecha larga (`martes, 05 de enero de 2027`)
  en confirmaciones y fichas.
- Importes: `$1,234.56`; moneda distinta de USD con su código (`EUR 1.234,56`).
- Números de documento: en `font-mono` y sin abreviar.

## Nombres accesibles

- Todo control tiene etiqueta visible o `aria-label`; los iconos usan
  `IconButton` con `label` y `title`.
- Los diálogos llevan `aria-labelledby` con `useId`; los estados de carga usan
  `role="status"` y los errores `role="alert"`.
- Los grupos de controles (CAPTCHA, OTP) usan `Field` sin `htmlFor` para exponer
  un grupo con nombre.

## Mantenimiento

- Antes de cambiar un texto, revisar la tabla de contrato E2E del plan: hay
  cadenas que la prueba usa como localizador. Si cambia una, se actualiza el
  script en el mismo commit.
- Los textos nuevos siguen esta guía; los existentes se migran por lotes.
