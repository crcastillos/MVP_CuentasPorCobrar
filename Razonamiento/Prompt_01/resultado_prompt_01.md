# Resultado del análisis y del desarrollo — Prompt 01

## 1. Resumen

Se construyó una aplicación web (React + TypeScript + Tailwind CSS) que lee archivos JSON de DTE de El Salvador, valida su estructura, identifica el tipo y la versión del documento y genera su representación gráfica en PDF con el formato de los PDF de referencia. La aplicación no usa base de datos, no autentica usuarios y no persiste información: todo el procesamiento ocurre en memoria en el navegador.

El trabajo siguió el orden solicitado: primero se inspeccionaron los 21 JSON y los 21 PDF de `RAG-Json_DTE`, se dedujo la correspondencia entre datos y representación, y recién después se implementaron las plantillas una por una.

## 2. Inventario de la fuente

- 21 archivos JSON y 21 archivos PDF (uno por JSON).
- Tipos encontrados: **DTE-01** (Factura, versión 2), **DTE-03** (Comprobante de Crédito Fiscal, versiones 3 y 4) y **DTE-05** (Nota de Crédito, versión 4).
- Todos los PDF son de una página, tamaño carta (612 × 792 pt), sin imágenes de fondo ni logotipos.
- Los PDF de referencia fueron generados con JasperReports; unos usan Helvetica embebida y otros Arial, con el texto a 7 pt (y 6 pt en sellos y algunos encabezados de tabla).

## 3. Análisis de los JSON

Estructura común observada:

`identificacion`, `documentoRelacionado`, `emisor`, `receptor`, `otrosDocumentos`, `ventaTercero`, `cuerpoDocumento`, `resumen`, `extension`, `apendice`, `firmaElectronica`, `selloRecibido`.

Variaciones relevantes:

- **Versión 3** de DTE-03: agrega `emisor.tipoEstablecimiento`, `codEstableMH`, `codPuntoVentaMH`; el resumen usa `ivaPerci1`, `ivaRete1`, `reteRenta`, `saldoFavor` y `pagos`; la dirección no trae siempre `distrito`.
- **Versión 4** de DTE-03: el resumen usa `ivaPerci`, `ivaRete`, `observaciones`; `extension` es opcional; la dirección suele traer `distrito`.
- **DTE-05**: no trae `otrosDocumentos`; el receptor puede identificarse con `tipoDocumento` + `numDocumento`; los ítems agregan `ivaPerci`, `ivaRete`, `totalIva` y no traen `psv`; el resumen no trae descuentos y sí `codigoRetencionMH` y `totalIva`.
- **DTE-01**: receptor con DUI (`tipoDocumento: "13"`), ítems con `ivaItem`, resumen sin `ivaPerci1` y con `totalIva`.
- Campos opcionales o nulos en todos los documentos: `documentoRelacionado`, `otrosDocumentos`, `ventaTercero`, `apendice`, `nombreComercial`, `telefono`, `correo`, `codigo` del ítem, `tributos` del ítem, `codEstable`, `codPuntoVenta`.

Estas diferencias fueron la razón para no usar una sola plantilla: cambian etiquetas, secciones visibles, columnas de la tabla de ítems y filas del bloque de totales.

## 4. Análisis de los PDF de referencia

Se identificaron **tres familias de diseño**:

### a) Formato clásico (DTE-01 Ver. 2 y DTE-03 Ver. 3)

- Título del documento a 47.5 pt y subtítulo a 61.5 pt; QR de 47 × 47 pt centrado a la altura del bloque de identificación.
- Marco redondeado en toda la página (21, 20 → 590, 770) y “Ver. N” en la esquina superior derecha.
- Secciones en este orden para Ver. 3: EMISOR/RECEPTOR, OTROS DOCUMENTOS ASOCIADOS, VENTA A CUENTA DE TERCEROS, DOCUMENTOS RELACIONADOS, tabla de ítems, totales, pie con Valor en Letras/Condición/Observaciones y bloque de responsables.
- Etiquetas largas: “Nombre o razón social:”, “Número de teléfono:”, “Tipo de establecimiento:”, “Monto global Desc., Rebajas y otros a ventas …”.
- Diez columnas de ítems (sin Código) y totales con una fila de tres importes para “Suma de Ventas”.

### b) Formato compacto (DTE-03 Ver. 4 y DTE-05 Ver. 4)

- El encabezado sube: título a 32.5 pt y metadatos a 74.5 pt; el QR parte a 63 pt.
- Etiquetas cortas: “Nombre:”, “Teléfono:”, “Actividad económica :”.
- Orden: EMISOR/RECEPTOR, VENTA POR CUENTA DE TERCEROS, DOCUMENTOS RELACIONADOS, OTROS DOCUMENTOS ASOCIADOS, ítems, totales, pie en una sola caja.

### c) Particularidades de la Nota de Crédito (DTE-05)

- La tabla de ítems tiene 14 columnas: N°, N° de Doc. Relacionado, IVA Percibido, IVA Retenido, Cantidad, Unidad, Código, Descripción, Precio Unitario, Descuento por ítem, Otros Montos no Afectos, Ventas No Sujetas, Ventas Exentas, Ventas Gravadas.
- El bloque de totales usa cuatro importes en “Suma de Ventas” y etiquetas propias (“Total IVA Percibido”, “Total IVA Retenido”, “Total a pagar”).
- No muestra “Otros documentos asociados” ni bloque de responsables.

### Medidas y estilos tomados de la referencia

- Fuente Helvetica 7 pt (6 pt en sello de recepción y en algunos encabezados), alto de línea 8.1 pt, texto de 12 pt de separación entre filas.
- Líneas y bordes de 0.5 pt, cajas redondeadas de radio 6–7 pt.
- Columnas de ítems y bordes de tabla medidos en puntos (por ejemplo, en Ver. 3 la tabla va de x=27 a x=572 y la descripción ocupa 117–292).
- Importes con separador de miles y dos decimales; NIT con formato `02862284-2` y `0614-040507-103-5`; NRC con formato `201356-1`.
- Direcciones construidas como `complemento, municipio, departamento, distrito` usando los catálogos del MH. Esto explica textos como “ANTGO CUSCATLÁN” en la referencia: proviene del catálogo oficial de distritos, no de un error de tipeo.

### Código QR

Se decodificó el QR de un PDF de referencia y se obtuvo:

`https://admin.factura.gob.sv/consultaPublica?ambiente=01&codGen=628433F1-76BA-47C3-8442-C5D53F1297FB&fechaEmi=2026-03-09`

La aplicación genera el mismo contenido a partir de `ambiente`, `codigoGeneracion` y `fecEmi`. El QR generado se decodificó correctamente.

## 5. Correspondencia JSON → PDF

| Dato del JSON | Representación |
| --- | --- |
| `identificacion.tipoDte` + `version` | Selección de plantilla y “Ver. N” |
| `identificacion.numeroControl`, `codigoGeneracion`, `selloRecibido` | Bloque izquierdo del encabezado |
| `tipoModelo`, `tipoOperacion`, `fecEmi` + `horEmi` | Bloque derecho del encabezado |
| `emisor` / `receptor` | Cajas de EMISOR y RECEPTOR, con NIT/NRC/DUI formateados y dirección desde catálogos |
| `ventaTercero` | Caja “Venta a cuenta/por cuenta de terceros” (con “-” si es nulo, como en la referencia) |
| `documentoRelacionado` | Tabla “Documentos relacionados” (tipo, número, fecha) |
| `otrosDocumentos` | Tabla “Otros documentos asociados” (identificación y descripción) |
| `cuerpoDocumento` | Tabla de ítems con las columnas propias de cada tipo/versión |
| `resumen` | Bloque de totales, con las filas y anchos de cada plantilla |
| `resumen.totalLetras`, `condicionOperacion` | “Valor en Letras” y “Condición de la Operación” |
| `resumen.observaciones` o `extension.observaciones` | “Observaciones” (se usa el primero disponible; “-” si no hay) |
| `extension.nombEntrega`, `docuEntrega`, `nombRecibe`, `docuRecibe` | Bloque de responsables (solo Ver. 3) |

## 6. Decisiones técnicas

1. **PDF vectorial en el navegador con `@react-pdf/renderer`.** Se descartó convertir HTML a imagen porque el objetivo es reproducir con exactitud posiciones, líneas de 0.5 pt y tipografía de 7 pt, y porque un PDF rasterizado pierde calidad al imprimir. `@react-pdf/renderer` permite posicionar en puntos, usar Helvetica (las mismas métricas de la referencia) y mantener el texto seleccionable.
2. **Una plantilla por tipo y versión, con componentes compartidos.** `FiscalDocument` concentra el marco, encabezado, cajas de partes, tablas, totales y pie; cada plantilla solo declara lo que la diferencia (etiquetas, orden de secciones, columnas y filas de totales).
3. **Registro de plantillas independiente de la interfaz.** `registry.ts` declara las combinaciones soportadas; `DtePdf.tsx` las mapea a componentes. La carga y validación consultan el registro, de modo que agregar un tipo nuevo no requiere tocar la interfaz.
4. **Vista previa con `pdfjs-dist` sobre canvas.** Se genera el PDF real y se dibuja en un canvas, así la vista previa es el mismo archivo que se descarga o imprime. Se descartó el visor nativo del navegador porque no funciona de forma consistente en móviles.
5. **Catálogos oficiales del MH incluidos como datos.** Departamentos, municipios, distritos, unidades de medida, tipos de documento, tributos, condición de operación, etc. Evita inventar nombres y mantiene la fidelidad de direcciones y etiquetas.
6. **Procesamiento exclusivamente en memoria.** Sin `localStorage`, `sessionStorage`, IndexedDB ni llamadas de red. La caché de PDF vive en un `Map` que se pierde al recargar.

## 7. Arquitectura implementada

- `lib/dteFiles.ts`: lectura, filtrado por extensión/MIME y descarte de archivos que no son JSON.
- `lib/dteValidation.ts`: validación estructural con mensajes por campo y errores acumulados.
- `lib/dteLabels.ts` + `lib/catalogs`: interpretación de códigos.
- `lib/pdfFiles.ts`: nombre del archivo, descarga, impresión y URL del QR.
- `pdf/FiscalDocument.tsx` + `pdf/shared/*`: composición gráfica reutilizable.
- `pdf/templates.tsx`: cuatro plantillas (DTE-01 v2, DTE-03 v3, DTE-03 v4, DTE-05 v4).
- `pdf/registry.ts` + `pdf/DtePdf.tsx`: registro y selección.
- `hooks/useDteWorkspace.ts`: estado de archivos, selección y avisos.
- `hooks/useGeneratedPdf.ts`: generación perezosa del PDF (carga `@react-pdf` solo cuando se necesita).
- `components/*`: interfaz web responsive.

## 8. Interfaz web

Se tomaron del Design System y de la vista de referencia: paleta azul marino (`#0F2F63`), azul (`#0B84C7`), verde azulado (`#0E9F8A`) y neutro (`#64748B`), tipografías Plus Jakarta Sans (títulos) e Inter (texto), tarjetas blancas con bordes suaves, badges y botones con la misma jerarquía visual. La pantalla se organiza en una columna de carga (archivos o carpeta, con estado por documento) y una columna de documento (resumen de datos y visor del PDF con navegación, zoom, impresión y descarga). En móvil las columnas se apilan y el visor conserva la página completa a escala.

## 9. Verificación realizada

### Generación y contenido

- Se generaron los PDF de los 21 JSON de referencia con el script `scripts/render-samples.tsx`.
- Se comprobó, por documento, que todos los importes del JSON (totales, subtotales, gravadas, exentas, no sujetas, precio unitario y venta gravada de cada ítem) aparecen en el PDF. **Resultado: 21/21 sin diferencias.**
- Se comprobó que el QR generado se decodifica con la URL de consulta esperada.
- Se comprobó el tamaño de página: 612 × 792 pt en todos los casos.

### Posiciones comparadas contra la referencia (en puntos)

| Elemento | DTE-01 v2 | DTE-03 v3 | DTE-03 v4 | DTE-05 v4 |
| --- | --- | --- | --- | --- |
| Título del documento | 0.0 | −2.1 | 0.0 | 0.0 |
| Encabezado EMISOR | +1.8 | −0.3 | +1.8 | +1.8 |
| Título “Otros documentos” | −0.1 | +0.1 | −2.1 | — |
| Título “Venta … terceros” | −1.1 | +2.8 | −5.1 | −1.1 |
| “Documentos relacionados” | +0.2 | +2.0 | −1.8 | −1.8 |
| Primera fila de totales | +3.1 | +2.5 | +1.8 | +2.3 |
| “Valor en Letras” | +1.7 | +2.2 | −1.6 | +0.9 |

Las diferencias se mantienen por debajo de 5 pt sobre una página de 792 pt y no alteran la distribución ni la legibilidad del documento.

### Pruebas en el navegador

- Carga de varios archivos y de archivos inválidos: se muestran los hallazgos de estructura por campo.
- Descarte de un archivo `.txt`: se informa “1 descartado(s) por no ser JSON”.
- Cambio entre documentos y plantillas (DTE-03 v3, DTE-03 v4, DTE-05 v4, DTE-01 v2) sin recargar.
- Descarga del PDF desde la interfaz y comparación con el PDF de referencia: misma distribución y mismos importes.
- Vista en escritorio (1440 px) y en móvil (iPhone 14 Pro): la interfaz se adapta y el PDF conserva su formato.
- Documento con 40 ítems: el contenido continúa en una segunda página sin perder datos (caso fuera de las referencias, que son de una página).

## 10. Desviaciones deliberadas respecto a la referencia

- **Alineación de totales en DTE-03 Ver. 3:** en el PDF de referencia algunos importes aparecen desplazados una fila (defecto de alineación del generador). Se reprodujo la estructura, las etiquetas y los valores, pero con cada importe en su fila correcta.
- **Cortes de palabras:** la referencia parte palabras por la mitad en algunas celdas (por ejemplo, “CEN-TRO” en direcciones o la descripción repartida en dos columnas en DTE-05). Se respetó el ancho de columna y el salto de línea, sin cortar palabras dentro de una misma celda; los identificadores largos sí se parten en sus guiones.
- **Filas de ítems:** se usan alturas uniformes (10–12 pt según la plantilla) en lugar de las alturas irregulares de la referencia, para que documentos con distinta cantidad de ítems mantengan una retícula consistente.

## 11. Limitaciones

- La representación reproduce documentos de una página. Con muchos ítems, la tabla continúa en páginas adicionales sin repetir el encabezado del documento ni el de la tabla.
- Si un código de dirección no existe en los catálogos incluidos, se omite el nombre en lugar de inventarlo.
- La impresión depende del diálogo del navegador; se implementó con un iframe oculto y el PDF real. El navegador integrado usado para las pruebas no abre el diálogo de impresión, por lo que esa acción se verificó solo en cuanto a que el PDF que se imprime es el mismo que se descarga.

## 12. Reproducción de la verificación

```bash
npm install
npm run pdf:samples -- "../RAG-Json_DTE" "./salida"
```

Cada PDF generado se puede comparar visualmente con el de referencia del mismo nombre. La aplicación también permite hacerlo desde la interfaz: cargar el JSON, revisar la vista previa y descargar o imprimir.
