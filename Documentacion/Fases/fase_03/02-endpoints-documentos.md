# Fase 03 · 02 — Endpoints de documentos

Base: `/api/dte`. Todos requieren `Authorization: Bearer`.

| Método | Ruta | Descripción | Respuesta |
|---|---|---|---|
| POST | `/dte` | Ingiere un JSON (≤ 6 MB) | `201 DocumentoDetalleDto` / `400` / `409` |
| GET | `/dte` | Lista documentos del usuario (filtros + paginación) | `200 PagedResult<DocumentoResumenDto>` |
| GET | `/dte/{id}` | Detalle normalizado | `200 DocumentoDetalleDto` / `404` |
| GET | `/dte/{id}/json` | JSON original | `200 application/json` / `404` |
| DELETE | `/dte/{id}` | Elimina el documento | `204` / `404` |

## Filtros de `GET /dte` (query string)

`tipoDte`, `version`, `fechaDesde`, `fechaHasta` (`DateOnly`), `numeroControl` (contiene), `codigoGeneracion` (exacto), `page` (default 1), `pageSize` (default 20, máx 100).

## Respuesta

`PagedResult<T>`: `{ "items": T[], "total": int, "page": int, "pageSize": int }`

`DocumentoResumenDto`: `id`, `tipoDte`, `version`, `ambiente`, `numeroControl`, `codigoGeneracion`, `fechaEmision`, `emisorNombre`, `emisorNit`, `receptorNombre`, `receptorNit`, `totalPagar`, `montoTotalOperacion`, `estado`, `createdAt`.

`DocumentoDetalleDto`: añade `horaEmision`, `totalLetras` y `items[]` (líneas del cuerpo).

## Errores

- Sin token → 401; token válido sin permiso → 403.
- Documento de otro usuario → 404 (no se revela existencia).
- JSON inválido / estructura incorrecta / plantilla inexistente → 400 con hallazgos.
- Duplicado → 409.
