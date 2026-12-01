# 02 — Modelo de datos relacional

> Propuesta de diseño (Etapa 2). No se crea la base de datos; este documento es la especificación para una futura implementación.
> Nombres de tablas en plural (`snake_case`), columnas en `snake_case`. El dominio se nombra en español, coherente con la SPA.

## 1. Estrategia general: núcleo normalizado + JSON nativo

Los DTE son **documentos inmutables** con estructura variable por tipo/versión. Se adopta un modelo híbrido:

1. **Núcleo relacional normalizado** para los datos que se consultan, filtran, indexan y relacionan con frecuencia: identificación del documento, partes (emisor/receptor), líneas del cuerpo, tributos, pagos y documentos relacionados.
2. **Columnas JSON nativas** para: (a) el **JSON original completo** (`json_original`), garantía de trazabilidad e integridad, y (b) secciones opcionales/heterogéneas (`extension`, `apendice`, `otros_documentos`, `venta_tercero`) cuyo contenido no se consulta relacionalmente y varía entre tipos.

**Justificación:**

- Los DTE tienen propiedades comunes (identificación, partes, líneas, totales) que soportan consultas y reportes; normalizarlas evita parsear JSON para cada filtro.
- Tienen también propiedades específicas por tipo/versión (`ivaPerci1` vs `ivaPerci`, `tributos` del ítem, `extension`, `apendice`); forzar una tabla por variación llevaría a decenas de columnas nulas o a una tabla por tipo.
- El JSON original no sustituye la normalización: se conserva para trazabilidad/auditoría/regeneración, pero las consultas usan las columnas normalizadas.

## 2. Entidades propuestas

### Entidades de negocio (7)

| # | Entidad (tabla) | Origen en el JSON | Descripción |
|---|---|---|---|
| 1 | `documentos` | raíz + `identificacion` + `resumen` (totales) | Documento DTE: identificación, totales, estado, propietario y JSON original |
| 2 | `emisores` | `emisor` | Parte emisora (dimensión desduplicada por NIT) |
| 3 | `receptores` | `receptor` | Parte receptora (dimensión desduplicada) |
| 4 | `documento_items` | `cuerpoDocumento[]` | Líneas/detalle del cuerpo del documento |
| 5 | `documento_tributos` | `resumen.tributos[]` | Tributos del resumen |
| 6 | `documento_pagos` | `resumen.pagos[]` | Pagos del resumen |
| 7 | `documento_relacionados` | `documentoRelacionado[]` | Documentos relacionados |

### Entidades de seguridad (2)

| # | Entidad (tabla) | Descripción |
|---|---|---|
| 8 | `usuarios` | Cuentas de acceso (propietarios de documentos) |
| 9 | `roles` | Roles/permisos (relación N:M con usuarios) |

> `usuarios_roles` (tabla de unión N:M) se detalla en §4.

### Catálogos (maestros, 12)

Se documentan en `03-CATALOGOS.md`. Tablas: `departamentos`, `municipios`, `distritos`, `unidades_medida`, `tipos_item`, `condiciones_operacion`, `tipos_documento`, `tributos`, `tipos_documento_identificacion`, `tipos_establecimiento`, `formas_pago`, `actividades_economicas` (nueva, pendiente de fuente oficial).

## 3. Atributos por entidad

Convenciones de tipos:

- PK = `BIGINT IDENTITY` (subrogada) salvo catálogos; claves naturales con `UNIQUE`.
- Importes = `DECIMAL(18,2)`; cantidades/precios unitarios = `DECIMAL(18,4)`; impuestos unitarios (`iva_item`, `psv`) = `DECIMAL(18,4)`.
- `JSONB` para columnas JSON (PostgreSQL); ver decisión de motor en `07-DECISIONES-TECNOLOGICAS.md`.
- Fechas/horas: `fecha_emision DATE`, `hora_emision TIME` (con tolerancia de formato en la capa de ingesta). Códigos del MH: `VARCHAR` corto.

### 3.1 `documentos`

| Columna | Tipo | Restricciones | Origen |
|---|---|---|---|
| id | BIGINT | PK | — |
| usuario_id | BIGINT | FK `usuarios.id`, NOT NULL | Propietario |
| tipo_dte | CHAR(2) | NOT NULL | identificacion.tipoDte |
| version | INT | NOT NULL | identificacion.version |
| ambiente | VARCHAR(10) | NOT NULL | identificacion.ambiente |
| numero_control | VARCHAR(50) | NOT NULL | identificacion.numeroControl |
| codigo_generacion | VARCHAR(50) | NOT NULL, UNIQUE | identificacion.codigoGeneracion |
| tipo_modelo | INT | NULL | identificacion.tipoModelo |
| tipo_operacion | INT | NULL | identificacion.tipoOperacion |
| tipo_contingencia | INT | NULL | identificacion.tipoContingencia |
| motivo_contin | VARCHAR(500) | NULL | identificacion.motivoContin |
| fecha_emision | DATE | NOT NULL | identificacion.fecEmi |
| hora_emision | TIME | NULL | identificacion.horEmi |
| tipo_moneda | VARCHAR(3) | NULL | identificacion.tipoMoneda |
| emisor_id | BIGINT | FK `emisores.id`, NOT NULL | emisor |
| receptor_id | BIGINT | FK `receptores.id`, NOT NULL | receptor |
| total_no_suj | DECIMAL(18,2) | NULL | resumen.totalNoSuj |
| total_exenta | DECIMAL(18,2) | NULL | resumen.totalExenta |
| total_gravada | DECIMAL(18,2) | NULL | resumen.totalGravada |
| sub_total_ventas | DECIMAL(18,2) | NULL | resumen.subTotalVentas |
| descu_no_suj | DECIMAL(18,2) | NULL | resumen.descuNoSuj |
| descu_exenta | DECIMAL(18,2) | NULL | resumen.descuExenta |
| descu_gravada | DECIMAL(18,2) | NULL | resumen.descuGravada |
| porcentaje_descuento | DECIMAL(9,4) | NULL | resumen.porcentajeDescuento |
| total_descu | DECIMAL(18,2) | NULL | resumen.totalDescu |
| sub_total | DECIMAL(18,2) | NULL | resumen.subTotal |
| iva_perci | DECIMAL(18,2) | NULL | resumen.ivaPerci |
| iva_rete | DECIMAL(18,2) | NULL | resumen.ivaRete |
| iva_perci1 | DECIMAL(18,2) | NULL | resumen.ivaPerci1 |
| iva_rete1 | DECIMAL(18,2) | NULL | resumen.ivaRete1 |
| rete_renta | DECIMAL(18,2) | NULL | resumen.reteRenta |
| total_iva | DECIMAL(18,2) | NULL | resumen.totalIva |
| monto_total_operacion | DECIMAL(18,2) | NOT NULL | resumen.montoTotalOperacion |
| total_no_gravado | DECIMAL(18,2) | NULL | resumen.totalNoGravado |
| total_pagar | DECIMAL(18,2) | NOT NULL | resumen.totalPagar |
| saldo_favor | DECIMAL(18,2) | NULL | resumen.saldoFavor |
| total_letras | VARCHAR(1000) | NOT NULL | resumen.totalLetras |
| condicion_operacion | INT | NULL | resumen.condicionOperacion |
| num_pago_electronico | VARCHAR(100) | NULL | resumen.numPagoElectronico |
| codigo_retencion_mh | VARCHAR(50) | NULL | resumen.codigoRetencionMH |
| observaciones | TEXT | NULL | resumen.observaciones |
| sello_recibido | TEXT | NULL | selloRecibido |
| extension | JSONB | NULL | extension (completa) |
| apendice | JSONB | NULL | apendice[] |
| otros_documentos | JSONB | NULL | otrosDocumentos[] |
| venta_tercero | JSONB | NULL | ventaTercero |
| json_original | JSONB | NOT NULL | JSON completo original |
| hash_sha256 | CHAR(64) | NOT NULL | SHA-256 del JSON original (normalizado/UTF-8) |
| estado | VARCHAR(20) | NOT NULL, DEFAULT 'VALIDADO' | Ciclo de ingesta (`VALIDADO`, `ERROR`, …) |
| created_at / updated_at | TIMESTAMPTZ | NOT NULL | Auditoría |

**Notas de diseño:**

- `identificacion` se **aplana** en `documentos` porque es 1:1 con el documento y sus campos son los más consultados. No se crea tabla `identificaciones`.
- `resumen` se **aplana parcialmente** en `documentos` (totales consultables) y sus colecciones (`tributos`, `pagos`) van a tablas 1:N. No se crea tabla `resumenes`.
- `firma_electronica` **no se duplica como columna** (es larga y no se consulta): permanece dentro de `json_original`. `sello_recibido` sí se expone como columna porque el encabezado lo muestra y es útil para búsquedas.
- `extension`/`apendice`/`otros_documentos`/`venta_tercero` se almacenan en JSONB porque son opcionales, heterogéneos y no se filtran relacionalmente en el MVP.

**Índices propuestos:** `UNIQUE(codigo_generacion)`; `(usuario_id)`; `(usuario_id, fecha_emision)`; `(tipo_dte, version)`; `(emisor_id)`; `(receptor_id)`; `(numero_control)`; GIN sobre `json_original` y sobre `hash_sha256` (búsqueda de duplicados por huella).

### 3.2 `emisores`

| Columna | Tipo | Restricciones | Origen |
|---|---|---|---|
| id | BIGINT | PK | — |
| nit | VARCHAR(20) | NULL, índice único filtrado (solo no nulos) | emisor.nit |
| nrc | VARCHAR(20) | NULL | emisor.nrc |
| nombre | VARCHAR(500) | NOT NULL | emisor.nombre |
| cod_actividad | VARCHAR(20) | NULL | emisor.codActividad |
| desc_actividad | VARCHAR(500) | NULL | emisor.descActividad |
| nombre_comercial | VARCHAR(500) | NULL | emisor.nombreComercial |
| tipo_establecimiento | VARCHAR(10) | NULL | emisor.tipoEstablecimiento |
| telefono | VARCHAR(50) | NULL | emisor.telefono |
| correo | VARCHAR(250) | NULL | emisor.correo |
| cod_estable | VARCHAR(50) | NULL | emisor.codEstable |
| cod_punto_venta | VARCHAR(50) | NULL | emisor.codPuntoVenta |
| cod_estable_mh | VARCHAR(50) | NULL | emisor.codEstableMH |
| cod_punto_venta_mh | VARCHAR(50) | NULL | emisor.codPuntoVentaMH |
| direccion_departamento | VARCHAR(10) | NULL, FK `departamentos.codigo` | emisor.direccion.departamento |
| direccion_municipio | VARCHAR(10) | NULL, FK `municipios.codigo` | emisor.direccion.municipio |
| direccion_distrito | VARCHAR(10) | NULL, FK `distritos.codigo` | emisor.direccion.distrito |
| direccion_complemento | VARCHAR(500) | NULL | emisor.direccion.complemento |
| created_at / updated_at | TIMESTAMPTZ | NOT NULL | — |

**Decisión:** la dirección se modela como **columnas embebidas** (value object) en emisor/receptor, no como tabla separada. Es 1:1, no se consulta de forma independiente y evita un join innecesario; las FK a catálogos se mantienen. (Alternativa válida documentada: tabla `direcciones` 1:1 si más adelante se requiere historial de direcciones.)

**Desduplicación:** se reutiliza la fila de emisor por `nit` (cuando existe). Si el emisor no trae NIT, se inserta una fila nueva por documento (snapshot). La fidelidad histórica queda garantizada por `documentos.json_original`.

### 3.3 `receptores`

| Columna | Tipo | Restricciones | Origen |
|---|---|---|---|
| id | BIGINT | PK | — |
| tipo_documento | VARCHAR(10) | NULL | receptor.tipoDocumento |
| num_documento | VARCHAR(50) | NULL | receptor.numDocumento |
| nit | VARCHAR(20) | NULL | receptor.nit |
| nrc | VARCHAR(20) | NULL | receptor.nrc |
| nombre | VARCHAR(500) | NOT NULL | receptor.nombre |
| cod_actividad | VARCHAR(20) | NULL | receptor.codActividad |
| desc_actividad | VARCHAR(500) | NULL | receptor.descActividad |
| nombre_comercial | VARCHAR(500) | NULL | receptor.nombreComercial |
| telefono | VARCHAR(50) | NULL | receptor.telefono |
| correo | VARCHAR(250) | NULL | receptor.correo |
| direccion_departamento | VARCHAR(10) | NULL, FK `departamentos.codigo` | receptor.direccion.departamento |
| direccion_municipio | VARCHAR(10) | NULL, FK `municipios.codigo` | receptor.direccion.municipio |
| direccion_distrito | VARCHAR(10) | NULL, FK `distritos.codigo` | receptor.direccion.distrito |
| direccion_complemento | VARCHAR(500) | NULL | receptor.direccion.complemento |
| created_at / updated_at | TIMESTAMPTZ | NOT NULL | — |

**Desduplicación:** índice único filtrado sobre `(tipo_documento, num_documento)` cuando ambos no nulos y sobre `nit` cuando no nulo. Caso DUI (`tipo_documento='13'`) se desduplica por `num_documento`; caso NIT por `nit`.

### 3.4 `documento_items`

| Columna | Tipo | Restricciones | Origen |
|---|---|---|---|
| id | BIGINT | PK | — |
| documento_id | BIGINT | FK `documentos.id`, NOT NULL | cuerpoDocumento[i] |
| orden | INT | NOT NULL | posición (numItem) |
| num_item | INT | NULL | numItem |
| tipo_item | INT | NULL | tipoItem |
| numero_documento | VARCHAR(50) | NULL | numeroDocumento |
| codigo | VARCHAR(100) | NULL | codigo |
| cod_tributo | VARCHAR(20) | NULL | codTributo |
| descripcion | VARCHAR(1000) | NOT NULL | descripcion |
| cantidad | DECIMAL(18,4) | NOT NULL | cantidad |
| uni_medida | VARCHAR(10) | NULL, FK `unidades_medida.codigo` | uniMedida |
| precio_uni | DECIMAL(18,4) | NOT NULL | precioUni |
| monto_descu | DECIMAL(18,2) | NOT NULL DEFAULT 0 | montoDescu |
| venta_no_suj | DECIMAL(18,2) | NOT NULL DEFAULT 0 | ventaNoSuj |
| venta_exenta | DECIMAL(18,2) | NOT NULL DEFAULT 0 | ventaExenta |
| venta_gravada | DECIMAL(18,2) | NOT NULL DEFAULT 0 | ventaGravada |
| psv | DECIMAL(18,4) | NULL | psv |
| no_gravado | DECIMAL(18,2) | NULL | noGravado |
| iva_item | DECIMAL(18,4) | NULL | ivaItem |
| iva_perci | DECIMAL(18,2) | NULL | ivaPerci |
| iva_rete | DECIMAL(18,2) | NULL | ivaRete |
| total_iva | DECIMAL(18,2) | NULL | totalIva |
| tributos | JSONB | NULL | tributos[] (strings) |

**Índices:** `(documento_id)`; `(documento_id, orden)`.

### 3.5 `documento_tributos`

| Columna | Tipo | Restricciones | Origen |
|---|---|---|---|
| id | BIGINT | PK | — |
| documento_id | BIGINT | FK `documentos.id`, NOT NULL | resumen.tributos[i] |
| orden | INT | NOT NULL | posición |
| codigo | VARCHAR(20) | NOT NULL, FK `tributos.codigo` | tributo.codigo |
| descripcion | VARCHAR(250) | NULL | tributo.descripcion |
| valor | DECIMAL(18,2) | NOT NULL | tributo.valor |

### 3.6 `documento_pagos`

| Columna | Tipo | Restricciones | Origen |
|---|---|---|---|
| id | BIGINT | PK | — |
| documento_id | BIGINT | FK `documentos.id`, NOT NULL | resumen.pagos[i] |
| orden | INT | NOT NULL | posición |
| codigo | VARCHAR(20) | NOT NULL, FK `formas_pago.codigo` | pago.codigo |
| monto_pago | DECIMAL(18,2) | NOT NULL | pago.montoPago |
| plazo | VARCHAR(50) | NULL | pago.plazo |
| referencia | VARCHAR(250) | NULL | pago.referencia |
| periodo | INT | NULL | pago.periodo |

### 3.7 `documento_relacionados`

| Columna | Tipo | Restricciones | Origen |
|---|---|---|---|
| id | BIGINT | PK | — |
| documento_id | BIGINT | FK `documentos.id`, NOT NULL | documentoRelacionado[i] |
| orden | INT | NOT NULL | posición |
| tipo_documento | VARCHAR(10) | NOT NULL, FK `tipos_documento.codigo` | tipoDocumento |
| tipo_generacion | INT | NULL | tipoGeneracion |
| numero_documento | VARCHAR(50) | NOT NULL | numeroDocumento |
| fecha_emision | DATE | NULL | fechaEmision |

## 4. Cardinalidad y relaciones (matriz)

| Entidad principal | Relación | Entidad relacionada | Cardinalidad | Nota |
|---|---|---|---|---|
| `documentos` | pertenece a | `usuarios` | N:1 | Un usuario posee muchos documentos |
| `documentos` | emitido por | `emisores` | N:1 | Un emisor aparece en muchos documentos |
| `documentos` | dirigido a | `receptores` | N:1 | Un receptor aparece en muchos documentos |
| `documentos` | contiene | `documento_items` | 1:N | Líneas del cuerpo |
| `documentos` | tiene | `documento_tributos` | 1:N | Tributos del resumen |
| `documentos` | tiene | `documento_pagos` | 1:N | Pagos del resumen |
| `documentos` | referencia | `documento_relacionados` | 1:N | Documentos relacionados |
| `usuarios` | tiene | `roles` | N:M | vía `usuarios_roles` |
| `departamentos` | contiene | `municipios` | 1:N | Clave compuesta `(departamento, codigo)` |
| `departamentos` | contiene | `distritos` | 1:N | Clave compuesta `(departamento, codigo)` |

**Restricciones de integridad clave:**

- FK de `documento_items`/`documento_tributos`/`documento_pagos`/`documento_relacionados` con borrado en cascada (`ON DELETE CASCADE`) hacia `documentos`.
- FK de `documentos` a `emisores`/`receptores` con `ON DELETE RESTRICT` (no se borra una parte si la referencia un documento).
- `documentos.codigo_generacion` único (evita duplicados); `hash_sha256` para detección de duplicados por contenido.
- `CHECK` sobre `tipo_dte` (opcional, lista de tipos MH) y `estado` (enumerado).
- Índices únicos filtrados en `emisores.nit` y `receptores` (ver §3.2/§3.3).

## 5. Tratamiento de los tipos de DTE

Alternativas evaluadas:

| Alternativa | Pros | Contras | Decisión |
|---|---|---|---|
| Relacional 100 % normalizado | Consultas limpias | Explosión de columnas nulas o tablas por tipo; frágil ante nuevos tipos | No |
| Tablas específicas por tipo (herencia) | Tipado por tipo | Duplicación y joins complejos; difícil evolución | No |
| JSON nativo completo | Máxima flexibilidad | Pérdida de integridad relacional y de índices por columna | Complementario |
| **Núcleo normalizado + JSON nativo (híbrido)** | Consultas por columnas + flexibilidad + JSON original | Dos fuentes a sincronizar en la ingesta | **Sí (recomendado)** |

El núcleo es **genérico respecto al tipo**: `documentos.tipo_dte`/`version` seleccionan la interpretación; las columnas de totales y de ítems cubren la **unión** de campos de las cuatro plantillas actuales. Los campos que solo existen en un tipo (`iva_perci1` vs `iva_perci`, `rete_renta`, `saldo_favor`, `codigo_retencion_mh`, etc.) quedan como columnas nulas para los demás tipos. Así:

- Agregar un nuevo tipo/versión **no requiere migración** si sus campos ya están en la unión; si introduce un campo nuevo, se agrega una columna nula o se conserva solo en `json_original`.
- Las consultas por tipo usan `WHERE tipo_dte = …` + columnas relevantes.

## 6. Persistencia del JSON original

**Recomendación: conservar el JSON original completo en `documentos.json_original` (JSONB nativa), más `hash_sha256` para integridad.**

Razones:

- **Recuperación del documento original** (incluida `firmaElectronica` y `selloRecibido`): permite re-generar el PDF y auditar el documento exacto.
- **Trazabilidad y auditoría:** el JSON es la evidencia; la normalización es una proyección derivada.
- **Comparación:** `hash_sha256` permite detectar duplicados y verificar que la normalización no alteró datos.
- **Integridad:** la firma y el sello solo tienen sentido sobre el original; no se normalizan.
- **Rendimiento:** JSONB + GIN permite búsquedas textuales/estructurales sin depender solo de columnas.

Se descarta almacenar el JSON como **archivo externo** en el MVP (agrega gestión de blobs, permisos y respaldos) y como **única fuente** (perdería integridad relacional y consultas por columna). La estrategia es combinada: JSON original (fuente de verdad) + columnas normalizadas (consulta).

**Advertencia:** la columna JSON no sustituye a las columnas normalizadas; la ingesta debe poblar ambas y mantener coherencia (ver `08-PLAN-IMPLEMENTACION.md`).

## 7. Resumen de normalización

| Sección JSON | Representación |
|---|---|
| `identificacion` | Columnas en `documentos` (1:1) |
| `emisor` | Tabla `emisores` (N:1) |
| `receptor` | Tabla `receptores` (N:1) |
| `cuerpoDocumento[]` | Tabla `documento_items` (1:N) |
| `resumen` (totales) | Columnas en `documentos` |
| `resumen.tributos[]` | `documento_tributos` (1:N) |
| `resumen.pagos[]` | `documento_pagos` (1:N) |
| `documentoRelacionado[]` | `documento_relacionados` (1:N) |
| `extension` / `apendice[]` / `otrosDocumentos[]` / `ventaTercero` | JSONB en `documentos` |
| `firmaElectronica` | Solo dentro de `json_original` |
| JSON completo | `documentos.json_original` + `hash_sha256` |
