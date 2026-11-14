# Fase 03 — Gestión de documentos DTE

## Objetivo

Implementar ingesta (validación + normalización + persistencia), listado/consulta, recuperación del JSON original y borrado de documentos, con aislamiento por usuario.

## Entregables de código

| Ruta | Contenido |
|---|---|
| `TributoSV.Application/Documents/DocumentDtos.cs` | `DocumentoResumenDto`, `DocumentoDetalleDto`, `DocumentoItemDto`, `DocumentQuery`, `PagedResult<T>` |
| `TributoSV.Application/Documents/DteValidation.cs` | Validación estructural (paridad con la SPA) |
| `TributoSV.Application/Documents/DteNormalizer.cs` | JSON → entidades |
| `TributoSV.Application/Documents/IDocumentService.cs` + `DocumentService.cs` | Casos de uso |
| `TributoSV.Api/Controllers/DocumentosController.cs` | Endpoints |

## Decisiones

- **Ingesta como texto crudo:** el controlador lee el cuerpo completo (`Request.Body`) para calcular `hash_sha256` sobre los bytes exactos y conservar `json_original` sin alteraciones.
- **Detección de duplicados:** por `codigo_generacion` **o** `hash_sha256` → `409 DuplicateDteException`. La unicidad de `codigo_generacion` es **global** (según Stage-2).
- **Validación en paridad** con `dteValidation.ts`, más un chequeo estricto de formato `yyyy-MM-dd` para `fecEmi` (requerido para persistir `DateOnly`).
- **Plantillas soportadas** (`01-2`, `03-3`, `03-4`, `05-4`) verificadas contra un registro en `DteValidation.PlantillasSoportadas` (paridad con `pdf/registry.ts`).
- **Desduplicación de partes:** el emisor se reutiliza por `nit`; el receptor por `nit` o `(tipo_documento, num_documento)`; si no hay identificador, se inserta una fila nueva.
- **Sin FK a catálogos:** los códigos se guardan como texto (ver Fase 04). FK sí en `documentos→emisores/receptores/usuario` y en detalles (cascada).

## Criterios de aceptación

- [ ] `POST /api/dte` con un JSON de las 4 combinaciones → 201 y se persiste íntegro.
- [ ] `GET /api/dte/{id}/json` devuelve el JSON original sin cambios (hash estable).
- [ ] Un usuario no puede listar/obtener/borrar documentos de otro (403/404).
- [ ] Duplicado por `codigoGeneracion` → 409.
- [ ] JSON inválido o sin estructura → 400 con hallazgos.

## Detalle

- `01-validacion-e-ingesta.md`
- `02-endpoints-documentos.md`
- `03-aislamiento-usuario.md`
- `04-pruebas.md`
