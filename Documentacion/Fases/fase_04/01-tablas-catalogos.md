# Fase 04 · 01 — Tablas de catálogos

| Tabla | Clave | Estructura |
|---|---|---|
| `departamentos` | `codigo` único | codigo, nombre + control |
| `municipios` | `(departamento, codigo)` único | codigo, nombre, departamento + control |
| `distritos` | `(departamento, codigo)` único | codigo, nombre, departamento + control |
| `unidades_medida` | `codigo` único | codigo, nombre + control |
| `tipos_item` | `codigo` único | codigo, nombre + control |
| `condiciones_operacion` | `codigo` único | codigo, nombre + control |
| `tipos_documento` | `codigo` único | codigo, nombre + control |
| `tributos` | `codigo` único | codigo, nombre + control |
| `tipos_documento_identificacion` | `codigo` único | codigo, nombre + control |
| `tipos_establecimiento` | `codigo` único | codigo, nombre + control |
| `formas_pago` | `codigo` único | codigo, nombre + control |
| `actividades_economicas` | `codigo` único | codigo, nombre + control |
| `catalogo_importaciones` | `id` | auditoría de importaciones |

Columnas de control comunes: `activo`, `fuente`, `version_fuente`, `vigencia_desde`, `vigencia_hasta`, `created_at`, `updated_at`.

## Relación con las entidades DTE (códigos como texto)

| Catálogo | Referenciado desde |
|---|---|
| `departamentos/municipios/distritos` | `emisores.direccion_*`, `receptores.direccion_*` |
| `unidades_medida` | `documento_items.uni_medida` |
| `tipos_item` | `documento_items.tipo_item` |
| `condiciones_operacion` | `documentos.condicion_operacion` |
| `tipos_documento` | `documento_relacionados.tipo_documento` |
| `tributos` | `documento_tributos.codigo`, `documento_items.cod_tributo` |
| `tipos_documento_identificacion` | `receptores.tipo_documento` |
| `tipos_establecimiento` | `emisores.tipo_establecimiento` |
| `formas_pago` | `documento_pagos.codigo` |
| `actividades_economicas` | `emisores.cod_actividad`, `receptores.cod_actividad` (propuesto) |

> En el MVP estas referencias **no** son FK (los códigos se guardan como texto), decisión tomada en Fase 01 para tolerar códigos que aún no estén en los catálogos. Las FK pueden añadirse cuando el seed esté garantizado.
