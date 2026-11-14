# 01 — Análisis de la implementación actual (Etapa 1)

> Documento de la Etapa 2 (diseño y arquitectura). Solo lectura/análisis; no se modifica la SPA.
> Toda afirmación "comprobada" se verificó contra el código fuente del repositorio. Las afirmaciones "propuestas" o "pendiente de verificación" se marcan explícitamente.

## 1. Resumen

`tributo-sv-dte` ("Tributo SV DTE") es una **SPA de navegador sin backend** que lee archivos JSON de Documentos Tributarios Electrónicos (DTE) de El Salvador, valida su estructura, identifica tipo y versión, y genera su representación gráfica en PDF conforme a los documentos de referencia. Todo el procesamiento es en memoria: no hay servidor, base de datos, autenticación ni persistencia.

Estado: **MVP funcional** (Etapa 1 completada). Cuatro plantillas de representación gráfica; sin pruebas automatizadas ni despliegue definido.

## 2. Tecnologías identificadas

| Componente | Tecnología | Versión (`package.json`) | Responsabilidad |
|---|---|---|---|
| Interfaz | React + React DOM | ^19.3.1 | Componentes de la SPA |
| Lenguaje | TypeScript | ~7.0.2 | Tipado del dominio y componentes |
| Build / dev server | Vite | ^8.3.6 | Bundling y servidor de desarrollo |
| Plugin React | `@vitejs/plugin-react` | ^6.1.2 | JSX y Fast Refresh |
| Estilos | Tailwind CSS | ^4.3.5 | Utilidades CSS y tokens `@theme` |
| Integración Tailwind | `@tailwindcss/vite` | ^4.3.5 | Procesamiento en Vite |
| Generación de PDF | `@react-pdf/renderer` | ^4.9.0 | Composición vectorial del PDF en el cliente |
| Vista previa | `pdfjs-dist` | ^6.5.438 | Render del PDF en canvas + worker |
| Código QR | `qrcode` | ^1.5.4 | QR como Data URL |
| Tipografías | `@fontsource-variable/inter`, `@fontsource-variable/plus-jakarta-sans`, `@fontsource/jetbrains-mono` | ^5.3.0 | Fuentes empaquetadas |
| Linter | oxlint | ^1.90.0 | Reglas React/TS/hooks |
| Ejecución de scripts | tsx | ^4.23.15 | Script de generación masiva |

**No hay** framework backend, ORM, base de datos, cliente HTTP ni servicio de autenticación. No se identificaron llamadas de red en `src/` (la única URL externa es la que se codifica dentro del QR, sin realizar peticiones).

## 3. Estructura de directorios

```text
.
├─ index.html                  Documento raíz SPA
├─ vite.config.ts              Plugins React + Tailwind
├─ tsconfig.json / tsconfig.app.json / tsconfig.node.json / tsconfig.scripts.json
├─ .oxlintrc.json              Linter
├─ package.json                Dependencias y scripts
├─ public/favicon.svg
├─ scripts/render-samples.tsx  Generación masiva de PDF desde carpeta JSON (Node)
├─ src/
│  ├─ main.tsx                 Punto de entrada; monta App y carga fuentes
│  ├─ App.tsx                  Composición de pantalla, estados, pie de página
│  ├─ index.css                Tailwind + tokens de diseño
│  ├─ assets/                  hero.png, vite.svg (sin referencias en el código)
│  ├─ components/
│  │  ├─ AppHeader.tsx         Cabecera fija ("Solo lectura")
│  │  ├─ UploadPanel.tsx       Carga, avisos y lista de documentos
│  │  ├─ FileRow.tsx           Estado y acciones por archivo
│  │  ├─ DocumentSummary.tsx   Resumen de datos del DTE seleccionado
│  │  ├─ PdfPreview.tsx        Visor canvas, zoom, descarga e impresión
│  │  └─ ui/                   Button, Card/Badge, iconos SVG
│  ├─ hooks/
│  │  ├─ useDteWorkspace.ts    Estado de archivos y selección
│  │  └─ useGeneratedPdf.ts    Generación perezosa del PDF + caché en memoria
│  ├─ lib/
│  │  ├─ catalogs/index.ts     Catálogos del MH como datos tipados
│  │  ├─ dteFiles.ts           Lectura, filtro y descarte
│  │  ├─ dteValidation.ts      Validación estructural y advertencias
│  │  ├─ dteLabels.ts          Códigos → nombres (catálogos)
│  │  ├─ format.ts             Moneda, NIT, NRC, fechas, tamaños
│  │  └─ pdfFiles.ts           URL QR, nombre de archivo, descarga, impresión
│  ├─ pdf/
│  │  ├─ DtePdf.tsx            Mapeo tipo/versión → plantilla
│  │  ├─ registry.ts           Registro de plantillas disponibles
│  │  ├─ FiscalDocument.tsx    Composición común de la representación
│  │  ├─ templates.tsx         Cuatro plantillas + configuraciones
│  │  ├─ generate.tsx          QR + pdf().toBlob()
│  │  ├─ theme.ts              Métricas, estilos, callback de partición
│  │  └─ shared/               Encabezado, partes, secciones, tablas, pie, marco
│  └─ types/dte.ts             Interfaces del DTE
└─ Razonamiento/Prompt_01/resultado_prompt_01.md   Análisis técnico de referencia
```

## 4. Componentes principales y flujo funcional

1. **Carga** (`UploadPanel` → `useDteWorkspace` → `dteFiles.leerArchivosDte`): input de archivos, input de carpeta (`webkitdirectory`) y arrastrar/soltar.
2. **Filtrado y descarte** (`dteFiles.ts`): acepta solo `.json` (por extensión o MIME `application/json`); descarta el resto; límite `MAX_BYTES = 6 MB` por archivo.
3. **Validación** (`dteValidation.validarEstructuraDte`): valida bloques `identificacion`, `emisor`, `receptor`, `cuerpoDocumento` y `resumen`; acumula hasta 6 hallazgos y lanza `DteValidationError`. `advertenciasDte` genera avisos si falta `selloRecibido`, `firmaElectronica` o `resumen.pagos`.
4. **Selección de plantilla** (`pdf/registry.getTemplate`): compara `tipoDte` + `version` contra el registro.
5. **Generación de PDF** (`pdf/generate.generarPdf`): construye el QR (`qrcode`) con la URL de consulta pública y compone el PDF con `@react-pdf/renderer`.
6. **Vista previa** (`PdfPreview`): renderiza el PDF real con `pdfjs-dist` sobre canvas; paginación y zoom 60–240 % (pasos de 20 %).
7. **Descarga/impresión** (`pdfFiles.ts`): descarga del `Blob` y `window.print()` vía iframe oculto.
8. **Resumen** (`DocumentSummary`): tarjeta con tipo, versión, plantilla, ambiente, total, emisor, receptor, emisión y código de generación.

El PDF generado es **la representación gráfica del JSON**; no es el documento electrónico original ni lo sustituye (la firma y el sello viajan en el JSON).

## 5. Tipos de DTE soportados

El tipo `TipoDte` en `types/dte.ts` limita a `'01' | '03' | '05'`, pero `TIPO_DTE_LABELS` (en `dteLabels.ts`) nombra once tipos: 01, 03, 04, 05, 06, 07, 08, 09, 11, 14, 15.

**Con plantilla de representación (4 combinaciones)** — `pdf/registry.ts`:

| tipoDte | version | Nombre | Plantilla |
|---|---|---|---|
| 01 | 2 | Factura | `FacturaV2` |
| 03 | 3 | Comprobante de Crédito Fiscal | `ComprobanteCreditoFiscalV3` |
| 03 | 4 | Comprobante de Crédito Fiscal | `ComprobanteCreditoFiscalV4` |
| 05 | 4 | Nota de Crédito | `NotaCreditoV4` |

Cualquier otra combinación se rechaza con mensaje "no existe una plantilla". **No presuponer estructura única**: las cuatro plantillas difieren en etiquetas, orden de secciones, columnas de ítems y filas de totales.

## 6. Estructura de los objetos JSON

Contratos reales en `src/types/dte.ts`. Se resumen las secciones con su obligatoriedad según la validación (`validarEstructuraDte`) y el uso en las plantillas.

### 6.1 `identificacion` — `DteIdentificacion`

| Campo | Tipo | Obligatorio (validación) | Uso |
|---|---|---|---|
| version | number | Sí | Plantilla + "Ver. N" |
| ambiente | string | Sí | Badge + URL QR |
| tipoDte | string | Sí | Plantilla + título |
| numeroControl | string | Sí | Encabezado |
| codigoGeneracion | string | Sí | Encabezado + QR + nombre de archivo |
| tipoModelo | number | No (validación no lo exige) | "Modelo de Facturación" |
| tipoOperacion | number | No | "Tipo de Transmisión" |
| tipoContingencia | number\|null | No | — (no renderizado) |
| motivoContin | string\|null | No | — (no renderizado) |
| fecEmi | string | Sí | Encabezado + QR |
| horEmi | string | Sí | Encabezado |
| tipoMoneda | string | No | — (no renderizado) |

### 6.2 `emisor` — `DteEmisor` / `receptor` — `DteReceptor`

Campos (todos opcionales excepto `nombre`):

- Emisor: `nit`, `nrc`, `nombre` (obligatorio), `codActividad`, `descActividad`, `nombreComercial`, `tipoEstablecimiento`, `direccion` {`departamento`,`municipio`,`distrito`,`complemento`}, `telefono`, `correo`, `codEstable`, `codPuntoVenta`, `codEstableMH`, `codPuntoVentaMH`.
- Receptor: `tipoDocumento`, `numDocumento`, `nit`, `nrc`, `nombre` (obligatorio), `codActividad`, `descActividad`, `nombreComercial`, `direccion`, `telefono`, `correo`.

La dirección se construye como `complemento, municipio, departamento, distrito` resolviendo códigos con catálogos (`dteLabels`). El documento de identificación del receptor se resuelve con `format.documentoIdentificacion`: DUI si `tipoDocumento === '13'`, NIT si `'36'` o si solo hay `nit`.

### 6.3 `cuerpoDocumento` — `DteCuerpoItem[]` (obligatorio, no vacío)

Campos por ítem:

| Campo | Obligatorio | Notas |
|---|---|---|
| numItem | No | Número de línea |
| tipoItem | No | Código catálogo |
| numeroDocumento | No | Solo DTE-05 (N° Doc. Relacionado) |
| codigo | No | Código del producto (no en v3) |
| codTributo | No | No renderizado |
| descripcion | Sí | Descripción |
| cantidad | Sí (numérico) | |
| uniMedida | No | Código catálogo |
| precioUni | Sí (numérico) | |
| montoDescu | No | Descuento por ítem |
| ventaNoSuj / ventaExenta / ventaGravada | No | Ventas por clase |
| tributos | string[] \| null | No renderizado (índice) |
| psv | No | No renderizado |
| noGravado | No | "Otros montos no afectos" |
| ivaItem | No | Solo DTE-01 |
| ivaPerci / ivaRete | No | Solo DTE-05 (columnas) |
| totalIva | No | No renderizado en detalle |

### 6.4 `resumen` — `DteResumen` (obligatorio)

| Campo | Obligatorio (validación) | Notas |
|---|---|---|
| totalNoSuj / totalExenta / totalGravada | No | "Suma de Ventas" |
| subTotalVentas | No | |
| descuNoSuj / descuExenta / descuGravada | No | Descuentos globales |
| porcentajeDescuento / totalDescu | No | No renderizado |
| tributos | DteTributo[] \| null | `{codigo, descripcion, valor}`; la etiqueta del IVA sale de `tributos[0]` |
| subTotal | No | |
| ivaPerci / ivaRete | No | v4 |
| ivaPerci1 / ivaRete1 / reteRenta | No | v3 |
| totalIva | No | DTE-01/05 |
| montoTotalOperacion | Sí | |
| totalNoGravado | No | |
| totalPagar | Sí | |
| totalLetras | Sí | "Valor en Letras" |
| saldoFavor | No | No renderizado |
| observaciones | No | "Observaciones" |
| condicionOperacion | No | "Condición de la Operación" |
| pagos | DtePago[] \| null | `{codigo, montoPago, plazo?, referencia?, periodo?}`; no renderizado en PDF |
| numPagoElectronico | No | No renderizado |
| codigoRetencionMH | No | DTE-05 |

### 6.5 Secciones opcionales

| Sección | Tipo | Renderizado |
|---|---|---|
| `documentoRelacionado` | `DteDocumentoRelacionado[]` (`tipoDocumento`, `tipoGeneracion?`, `numeroDocumento`, `fechaEmision`) | Tabla "Documentos relacionados" |
| `otrosDocumentos` | `DteOtroDocumento[]` (`codDocAsociado?`, `descDocumento?`, `detalleDocumento?`, `nombreResponsable?`) | Tabla "Otros documentos asociados" |
| `ventaTercero` | `{nit?, nombre?}` | Caja "Venta a cuenta de terceros" |
| `extension` | `DteExtension` (`nombEntrega`, `docuEntrega`, `nombRecibe`, `docuRecibe`, `observaciones`, `placaVehiculo`) | Responsables (v3) + observaciones fallback |
| `apendice` | `DteApendiceItem[]` (`campo`, `etiqueta?`, `valor`) | No renderizado |
| `firmaElectronica` | string | No renderizado (solo advertencia si falta) |
| `selloRecibido` | string | Encabezado (bloque izquierdo) |

## 7. Propiedades obligatorias / opcionales / compartidas / específicas

- **Obligatorias (según validación actual):** `identificacion` (version, ambiente, tipoDte, numeroControl, codigoGeneracion, fecEmi, horEmi), `emisor.nombre`, `receptor.nombre`, `cuerpoDocumento` no vacío con `descripcion`/`cantidad`/`precioUni` numéricos, `resumen.totalLetras`, `resumen.totalPagar`, `resumen.montoTotalOperacion`. El resto se trata como opcional.
- **Compartidas (todas las plantillas):** identificacion, emisor, receptor, cuerpoDocumento, resumen, documentoRelacionado, ventaTercero, extension, apendice, firma, sello.
- **Específicas por tipo/versión (comprobado en referencia `Razonamiento/Prompt_01`):**
  - DTE-03 **v3**: `emisor.tipoEstablecimiento`, `codEstableMH`, `codPuntoVentaMH`; `resumen.ivaPerci1`, `ivaRete1`, `reteRenta`, `saldoFavor`, `pagos`; dirección a veces sin `distrito`; bloque de responsables desde `extension`.
  - DTE-03 **v4**: `resumen.ivaPerci`, `ivaRete`, `observaciones`; `extension` opcional; dirección suele traer `distrito`.
  - DTE-05 **v4**: sin `otrosDocumentos`; receptor con `tipoDocumento`+`numDocumento`; ítems con `ivaPerci`/`ivaRete`/`totalIva` y sin `psv`; `resumen` sin descuentos, con `codigoRetencionMH` y `totalIva`.
  - DTE-01 **v2**: receptor con DUI (`tipoDocumento: "13"`); ítems con `ivaItem`; resumen sin `ivaPerci1`, con `totalIva`.

## 8. Validaciones y manejo de errores

- `DteValidationError` agrupa hallazgos (máx. 6) por campo.
- Errores por archivo se muestran en `FileRow`/`EntryError` con recomendaciones.
- Errores de lectura, JSON inválido, tamaño excedido y plantilla inexistente se manejan por archivo sin interrumpir el lote.
- El PDF fallido se muestra como estado `error` en `useGeneratedPdf`.
- No hay validación de firma electrónica ni del sello: solo se advierte su ausencia.

## 9. Configuraciones existentes

- `vite.config.ts`: plugins `react()` y `tailwindcss()`. Sin `base`, sin `server`/`port` fijado.
- `tsconfig.app.json`: `target es2023`, `strict` heredado (no explícito aquí), `noUnusedLocals`, `noUnusedParameters`, `verbatimModuleSyntax`, `erasableSyntaxOnly`, `noEmit`, `jsx react-jsx`.
- `.oxlintrc.json`: plugins react/typescript/oxc; `react/rules-of-hooks` error, `react/only-export-components` warn.
- `.gitignore`: excluye `node_modules`, `dist`, `dist-ssr`, `*.local`, `.vscode/*` (salvo extensions.json), `*.sln`, `*.suo`, etc.
- No hay variables de entorno, `.env`, `import.meta.env` ni `process.env` en `src/`.

## 10. Dependencias externas y datos de referencia

- Dependencias de runtime: las listadas en §2. Sin servicios externos ni llamadas de red.
- URL del QR (solo codificada, no consultada): `https://admin.factura.gob.sv/consultaPublica?ambiente=&codGen=&fechaEmi=`.
- Los datos de referencia (21 JSON + 21 PDF de `RAG-Json_DTE`) **no están en el repositorio**; su análisis está documentado en `Razonamiento/Prompt_01/resultado_prompt_01.md`.

## 11. Implicaciones para la Etapa 2 (síntesis)

1. El dominio es **documento inmutable + partes + líneas + totales**, con variación por tipo/versión → favorece núcleo relacional normalizado + columna JSON nativa para el documento original y secciones variables.
2. Los catálogos del MH ya existen como datos en el cliente y deben trasladarse a tablas maestras versionadas.
3. La generación de PDF es exclusiva del cliente (`@react-pdf/renderer`); el backend debe ser **fuente de datos**, no reimplementar el render.
4. No hay autenticación ni separación por usuario → la Etapa 2 debe introducir propiedad de documentos y control de acceso.
