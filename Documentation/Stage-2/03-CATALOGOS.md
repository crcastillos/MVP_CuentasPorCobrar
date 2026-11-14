# 03 — Catálogos y datos maestros

> Propuesta de diseño (Etapa 2). Los catálogos actuales existen como datos estáticos en `src/lib/catalogs/index.ts`. Esta etapa los traslada a tablas maestras versionadas en la base de datos.

## 1. Origen actual (comprobado)

`src/lib/catalogs/index.ts` declara dos formas de registro y once catálogos:

```ts
export interface CatalogoItem { codigo: string; nombre: string }
export interface CatalogoConDepartamento { codigo: string; nombre: string; departamento: string }
```

El comentario del archivo indica "Catálogos oficiales del Ministerio de Hacienda (CAT-002 … CAT-022)", pero **no se especifica la correspondencia exacta catálogo ↔ código CAT por registro**. Los nombres CAT concretos quedan **pendientes de verificación** contra la fuente oficial.

## 2. Catálogos identificados

| # | Catálogo (tabla propuesta) | Estructura actual | Propósito / uso en la SPA |
|---|---|---|---|
| 1 | `departamentos` | `codigo`, `nombre` | Dirección del emisor/receptor |
| 2 | `municipios` | `codigo`, `nombre`, `departamento` | Dirección (clave compuesta con departamento) |
| 3 | `distritos` | `codigo`, `nombre`, `departamento` | Dirección (clave compuesta con departamento) |
| 4 | `unidades_medida` | `codigo`, `nombre` | `cuerpoDocumento.uniMedida` |
| 5 | `tipos_item` | `codigo`, `nombre` | `cuerpoDocumento.tipoItem` |
| 6 | `condiciones_operacion` | `codigo`, `nombre` | `resumen.condicionOperacion` |
| 7 | `tipos_documento` | `codigo`, `nombre` | `documentoRelacionado.tipoDocumento` y tipo DTE |
| 8 | `tributos` | `codigo`, `nombre` | `resumen.tributos.codigo` / `cuerpoDocumento.codTributo` |
| 9 | `tipos_documento_identificacion` | `codigo`, `nombre` | `receptor.tipoDocumento` (DUI=13, NIT=36…) |
| 10 | `tipos_establecimiento` | `codigo`, `nombre` | `emisor.tipoEstablecimiento` |
| 11 | `formas_pago` | `codigo`, `nombre` | `resumen.pagos.codigo` |
| 12 | `actividades_economicas` | **no existe en la SPA** | `emisor.codActividad`/`receptor.codActividad` (CIUU) — nueva |

**Nota sobre actividades económicas:** la SPA actual **no resuelve** `codActividad`/`descActividad` contra un catálogo (imprime `descActividad` tal cual). Se añade como catálogo nuevo, necesario para validar/complementar, con fuente oficial **por confirmar**.

## 3. Estructura y campos propuestos

Todos los catálogos comparten columnas de control. Los códigos oficiales son la clave natural.

### 3.1 Columnas de control comunes

| Columna | Tipo | Propósito |
|---|---|---|
| id | BIGINT | PK subrogada |
| codigo | VARCHAR | Identificador oficial (clave natural) |
| nombre | VARCHAR | Descripción oficial |
| activo | BOOLEAN | Estado del registro (true/false) |
| fuente | VARCHAR | Fuente oficial de la descarga |
| version_fuente | VARCHAR | Versión o lote de la fuente |
| vigencia_desde / vigencia_hasta | DATE (nullable) | Vigencia |
| created_at / updated_at | TIMESTAMPTZ | Auditoría |

### 3.2 Catálogos territoriales

- `departamentos(codigo UNIQUE, nombre, …)`
- `municipios(codigo, nombre, departamento REFERENCES departamentos.codigo, …)` — `UNIQUE(departamento, codigo)`
- `distritos(codigo, nombre, departamento REFERENCES departamentos.codigo, …)` — `UNIQUE(departamento, codigo)`

> La jerarquía distrito→municipio **no** está modelada en la SPA actual (solo se vincula distrito y municipio al departamento). Si la estructura territorial vigente requiere municipio→distrito, se añade `municipio` a `distritos` en una fase posterior; **pendiente de verificación** con la fuente oficial.

### 3.3 Catálogos simples

`unidades_medida`, `tipos_item`, `condiciones_operacion`, `tipos_documento`, `tributos`, `tipos_documento_identificacion`, `tipos_establecimiento`, `formas_pago`, `actividades_economicas`: todos con `codigo UNIQUE` + `nombre` + columnas de control.

## 4. Relaciones con las entidades DTE

| Catálogo | Referenciado desde |
|---|---|
| `departamentos` | `emisores.direccion_departamento`, `receptores.direccion_departamento` |
| `municipios` | `emisores.direccion_municipio`, `receptores.direccion_municipio` |
| `distritos` | `emisores.direccion_distrito`, `receptores.direccion_distrito` |
| `unidades_medida` | `documento_items.uni_medida` |
| `tipos_item` | `documento_items.tipo_item` |
| `condiciones_operacion` | `documentos.condicion_operacion` |
| `tipos_documento` | `documento_relacionados.tipo_documento` |
| `tributos` | `documento_tributos.codigo`, `documento_items.cod_tributo` |
| `tipos_documento_identificacion` | `receptores.tipo_documento` |
| `tipos_establecimiento` | `emisores.tipo_establecimiento` |
| `formas_pago` | `documento_pagos.codigo` |
| `actividades_economicas` | `emisores.cod_actividad`, `receptores.cod_actividad` (propuesto) |

**Regla de integridad:** las FK a catálogos usan `ON DELETE RESTRICT`; un código en uso no se elimina, se marca `activo = false`.

## 5. Mecanismo conceptual de actualización

Los catálogos pueden cambiar con el tiempo, por lo que se requiere trazabilidad. Se propone un proceso por lotes (a implementar en una fase posterior; aquí solo se diseña):

1. **Descarga** desde la fuente oficial del MH (formato y URL **no verificados**; no se inventan).
2. **Validación** del archivo recibido: esquema esperado, códigos únicos, referencias departamento→municipio/distrito, codificación, y consistencia contra una versión previa.
3. **Normalización** a la estructura de las tablas maestras.
4. **Diferenciación (diff)** contra el estado actual por clave natural (`codigo`, o `(departamento, codigo)`): detecta **nuevos**, **modificados** y **eliminados**.
5. **Aplicación transaccional:** insertar nuevos, actualizar modificados y **no borrar** físicamente los eliminados (marcar `activo = false` y `vigencia_hasta`) para preservar integridad de las FK existentes.
6. **Auditoría:** registrar fuente, versión, fecha de carga y resumen de cambios por lote.

**Recomendaciones:**

- Tabla de auditoría `catalogo_importaciones(id, catalogo, fuente, version_fuente, filas_nuevas, filas_modificadas, filas_inactivas, ejecutado_por, ejecutado_en)`.
- El proceso debe ser **idempotente** y ejecutable por un rol administrador.
- No se actualizan catálogos dentro de la transacción de ingesta de documentos; son procesos separados.

## 6. Incertidumbres y decisiones pendientes

1. **Fuente oficial:** no se pudo verificar la URL ni el formato de descarga de los catálogos del MH; no se propone ninguna URL inventada.
2. **Correspondencia CAT-0XX:** el código del archivo menciona CAT-002…CAT-022 sin mapeo por catálogo; queda por confirmar.
3. **Actividades económicas (CIUU):** la SPA no las cataloga hoy; se requiere confirmar la fuente y el nivel de desglose.
4. **Estructura territorial:** si la vigente exige jerarquía municipio→distrito, ajustar `distritos` y las FK.
