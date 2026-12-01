# Fase 04 — Catálogos

## Objetivo

Tablas maestras de catálogos (ya creadas en Fase 01), seed desde los 11 catálogos de la SPA, consulta por API e importación por lotes (admin) con trazabilidad.

## Entregables de código

| Ruta | Contenido |
|---|---|
| `TributoSV.Domain/Entities/Catalogos.cs` | Entidades + interfaz `ICatalogo` |
| `TributoSV.Application/Catalogos/` | DTOs, `ICatalogoService`, `CatalogoService` |
| `TributoSV.Infrastructure/Persistence/CatalogSeeder.cs` | Siembra desde `seed/catalogs.json` |
| `TributoSV.Api/Controllers/CatalogosController.cs` | Endpoints |
| `Backend/scripts/export-catalogs.mjs` | Exporta `src/lib/catalogs/index.ts` → `Backend/seed/catalogs.json` |

## Decisiones

- **Seed desde los datos existentes de la SPA** (no de una fuente externa no verificada): se genera `Backend/seed/catalogs.json` con un script Node y se siembra al arrancar **solo si la tabla está vacía** (idempotente).
- **`actividades_economicas` queda sin seed** (fuente oficial pendiente); su tabla existe para uso futuro.
- **Importación por lotes** vía `POST /api/catalogos/importar` (admin): upsert por código, marca inactivos los que no vienen, y registra auditoría en `catalogo_importaciones`.
- **Sin FK a catálogos** desde las entidades de negocio (códigos guardados como texto); las tablas de catálogo son de consulta/validación.

## Pasos previos (una sola vez)

```bash
node Backend/scripts/export-catalogs.mjs
```

Esto crea `Backend/seed/catalogs.json`. Sin ese archivo, la siembra se omite con un aviso.

## Criterios de aceptación

- [ ] `GET /api/catalogos` lista los 12 nombres.
- [ ] `GET /api/catalogos/departamentos` devuelve los departamentos activos.
- [ ] Los catálogos sembrados coinciden con `src/lib/catalogs/index.ts`.
- [ ] `POST /api/catalogos/importar` (Admin) inserta/modifica/inactiva y audita.

## Detalle

- `01-tablas-catalogos.md`
- `02-seed-catalogos.md`
- `03-importacion-lotes.md`
