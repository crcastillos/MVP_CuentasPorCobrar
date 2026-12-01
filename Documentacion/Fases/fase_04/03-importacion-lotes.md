# Fase 04 · 03 — Importación por lotes

## Endpoint

`POST /api/catalogos/importar` (solo `Admin`).

```json
{
  "nombre": "departamentos",
  "fuente": "MH · CAT-…",
  "versionFuente": "2026-01",
  "items": [
    { "codigo": "01", "nombre": "Ahuachapán" },
    { "codigo": "02", "nombre": "Santa Ana" }
  ]
}
```

Para `municipios`/`distritos`, cada `item` incluye `"departamento": "01"`.

## Algoritmo (idempotente)

1. Carga la tabla y arma un diccionario por `codigo`.
2. Por cada `item`:
   - Existe → actualiza `nombre`, reactiva y registra modificación.
   - No existe → inserta.
3. Los códigos activos que **no** vienen en el payload se marcan `activo = false` (no se borran físicamente, preservando integridad).
4. Inserta una fila en `catalogo_importaciones` (fuente, versión, nuevos/modificados/inactivos, ejecutado por) y hace `SaveChanges`.

## Descarga desde fuente oficial (futuro)

La Etapa 2 documenta el mecanismo conceptual (descargar → validar → procesar → diff → aplicar). La **URL y formato oficiales no están verificados**, por lo que no se implementa la descarga automática: la importación recibe los datos ya estructurados por la API.

## Decisiones pendientes

1. Confirmar URL/formato oficial de los catálogos del MH.
2. Confirmar la correspondencia catálogo ↔ código CAT-0XX.
3. Cargar `actividades_economicas` (CIUU) cuando se confirme la fuente.
