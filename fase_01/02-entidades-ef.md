# Fase 01 · 02 — Entidades EF Core y correspondencia JSON

Tabla ↔ sección JSON (detalle completo en `Documentation/Stage-2/02-MODELO-DATOS.md`).

| Entidad (tabla) | Origen JSON | Notas |
|---|---|---|
| `Documento` (`documentos`) | raíz + `identificacion` + `resumen` (totales) | `json_original` (jsonb) + `hash_sha256`; `extension`/`apendice`/`otros_documentos`/`venta_tercero` en jsonb |
| `Emisor` (`emisores`) | `emisor` | desduplicado por `nit` (índice único filtrado) |
| `Receptor` (`receptores`) | `receptor` | desduplicado por `nit` o `(tipo_documento, num_documento)` |
| `DocumentoItem` (`documento_items`) | `cuerpoDocumento[]` | `tributos` en jsonb |
| `DocumentoTributo` (`documento_tributos`) | `resumen.tributos[]` | |
| `DocumentoPago` (`documento_pagos`) | `resumen.pagos[]` | |
| `DocumentoRelacionado` (`documento_relacionados`) | `documentoRelacionado[]` | |
| `Departamento/Municipio/Distrito/UnidadMedida/…` | catálogos MH | 12 tablas de catálogo |
| `CatalogoImportacion` (`catalogo_importaciones`) | — | auditoría de importaciones |
| Identity (`asp_net_users`, `asp_net_roles`, …) | — | `ApplicationUser`/`ApplicationRole` (Fase 02) |

## Tipos destacados

- Importes: `decimal(18,2)`; cantidades/precios unitarios: `decimal(18,4)`; `porcentaje_descuento`: `decimal(9,4)`.
- Fechas: `fecha_emision` `date` (`DateOnly`); `hora_emision` `time` (`TimeOnly?`).
- JSONB: `string` con `HasColumnType("jsonb")` (texto JSON en bruto, round-trip exacto).
- `estado`: enum `EstadoDocumento` convertido a string (`VALIDADO`/`ERROR`).

## Claves e índices

- `documentos.codigo_generacion` único.
- `documentos`: índices por `usuario_id`, `(usuario_id, fecha_emision)`, `(tipo_dte, version)`, `emisor_id`, `receptor_id`, `numero_control`, `hash_sha256`.
- `emisores.nit` y `receptores` con índices únicos filtrados (`WHERE col IS NOT NULL`).
- Detalles: índice `(documento_id)` y `(documento_id, orden)`; borrado en cascada.

## Mapeo de `UsuarioId`

`documentos.usuario_id` es `string` (Guid) con FK a `asp_net_users.id` (`ON DELETE RESTRICT`), configurado con `HasOne<ApplicationUser>().WithMany()`. El dominio no referencia Identity; solo guarda el Id.
