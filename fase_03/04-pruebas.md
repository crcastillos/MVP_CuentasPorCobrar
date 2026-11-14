# Fase 03 · 04 — Pruebas

## Manuales (Postman / curl)

1. Login con un usuario `A` → token.
2. `POST /api/dte` con un JSON DTE-01 v2 → 201; anotar `id`.
3. `GET /api/dte/{id}/json` → devuelve el JSON idéntico.
4. `GET /api/dte` → aparece en el listado.
5. Repetir `POST` con el mismo `codigoGeneracion` → 409.
6. `POST` con JSON inválido (sin `resumen`) → 400 con hallazgos.
7. `POST` con un JSON de tipo sin plantilla (p. ej. DTE-07) → 400 "no existe plantilla".
8. Login con usuario `B` → `GET /api/dte/{id}` del documento de `A` → 404.
9. `DELETE /api/dte/{id}` con `A` → 204; consultar de nuevo → 404.

## Verificación de integridad

- `hash_sha256` calculado sobre el texto recibido coincide con `SHA-256` del archivo subido.
- El documento con 40 ítems se ingiere y se listan todos los ítems en el detalle.

## Escenarios de regresión

- Un usuario sin rol no puede acceder a `/api/users` (403).
- Borrar un documento elimina sus hijos (items/tributos/pagos/relacionados) por cascada; el emisor/receptor **no** se eliminan (RESTRICT).
