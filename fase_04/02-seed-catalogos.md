# Fase 04 · 02 — Seed de catálogos

## Origen

Los 11 catálogos ya existen en la SPA en `src/lib/catalogs/index.ts`. Para no transcribirlos ni depender de una fuente externa no verificada, se extraen con un script Node.

## Pasos

```bash
node Backend/scripts/export-catalogs.mjs
```

Genera `Backend/seed/catalogs.json` con la forma:

```json
{
  "departamentos": [ { "codigo": "01", "nombre": "Ahuachapán" } ],
  "municipios":   [ { "codigo": "01", "nombre": "…", "departamento": "01" } ],
  "distritos":    [ { "codigo": "01", "nombre": "…", "departamento": "01" } ],
  "unidadesMedida": [ { "codigo": "…", "nombre": "…" } ],
  "tiposItem": [ … ], "condicionesOperacion": [ … ], "tiposDocumento": [ … ],
  "tributos": [ … ], "tiposDocumentoIdentificacion": [ … ],
  "tiposEstablecimiento": [ … ], "formasPago": [ … ]
}
```

## Siembra

`CatalogSeeder.SeedAsync` (al arrancar) lee `Catalogos:SeedPath` (por defecto `../seed/catalogs.json` relativo al content root) y siembra **cada tabla solo si está vacía**. Es idempotente; si el archivo no existe, registra un aviso y continúa.

## Nota

- `actividades_economicas` **no** se siembra (fuente oficial pendiente).
- Reejecutar el seed tras regenerar el JSON no duplica datos (se omite si la tabla ya tiene filas).
