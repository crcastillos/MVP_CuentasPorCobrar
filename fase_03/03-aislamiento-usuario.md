# Fase 03 · 03 — Aislamiento entre usuarios

## Regla

Toda operación de documentos filtra por `usuario_id == usuario_autenticado`.

```csharp
.Where(d => d.UsuarioId == usuarioId)
```

El `usuarioId` proviene del claim `sub` del JWT (vía `ICurrentUserService`), no del cuerpo de la petición.

## Comportamiento

- `GET /dte` solo lista los documentos del usuario.
- `GET /dte/{id}`, `GET /dte/{id}/json` y `DELETE /dte/{id}` incluyen `UsuarioId` en el `WHERE`; si el documento pertenece a otro usuario, se devuelve **404** (no se revela que existe).
- `POST /dte` asigna `UsuarioId` del token.

## Nota sobre unicidad global

`documentos.codigo_generacion` es único **globalmente**. Si dos usuarios distintos cargan el mismo DTE (p. ej., emisor y receptor), el segundo recibe 409.

**Decisión pendiente:** si se requiere que varios usuarios guarden el mismo documento, relajar la unicidad a `(usuario_id, codigo_generacion)` y ajustar la detección de duplicados. Por defecto se mantiene la unicidad global (Stage-2).

## Admin

El rol `Admin` gestiona usuarios y catálogos; por defecto **no** consulta documentos de otros usuarios (confirmar si se necesita un modo de supervisión).
