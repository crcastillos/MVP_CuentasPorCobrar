# Fase 03 · 01 — Validación e ingesta

## Flujo de `POST /api/dte`

```mermaid
sequenceDiagram
    participant C as Controller
    participant S as DocumentService
    participant D as PostgreSQL
    C->>C: Lee body crudo (≤ 6 MB)
    C->>S: IngestAsync(rawJson, usuarioId)
    S->>S: hash = SHA256(rawJson)
    S->>S: JsonDocument.Parse
    S->>S: DteValidation.Validar (hallazgos)
    S->>S: PlantillaSoportada(tipoDte, version)
    S->>S: Duplicado? (codigo_generacion || hash)
    S->>S: DteNormalizer.Normalizar
    S->>S: Resolver emisor/receptor (dedup)
    S->>D: Insertar documento + hijos
    S-->>C: DocumentoDetalleDto
```

## Validación estructural (paridad)

`DteValidation.Validar` replica `src/lib/dteValidation.ts`:

- `identificacion`: `version`, `ambiente`, `tipoDte`, `numeroControl`, `codigoGeneracion`, `fecEmi`, `horEmi` (+ formato de fecha).
- `emisor.nombre` y `receptor.nombre`.
- `cuerpoDocumento` no vacío, con `descripcion`, `cantidad` y `precioUni` numéricos.
- `resumen`: `totalLetras`, `totalPagar`, `montoTotalOperacion`.
- Máximo 6 hallazgos, lanzados como `ValidationException` → 400.

## Normalización

`DteNormalizer` mapea JSON → entidades (ver `02-entidades-ef.md` de Fase 01). Secciones variables (`extension`, `apendice`, `otrosDocumentos`, `ventaTercero`, `tributos` del ítem) se guardan como texto JSON en columnas `jsonb` vía `GetRawText()`.

## Integridad

- `json_original`: texto exacto recibido.
- `hash_sha256`: SHA-256 del texto (hex de 64 caracteres).
- El documento se guarda como `EstadoDocumento.Validado`.
