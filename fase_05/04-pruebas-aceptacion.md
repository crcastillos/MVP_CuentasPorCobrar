# Fase 05 · 04 — Pruebas de aceptación

## Backend

1. `dotnet build` de la solución sin errores.
2. `dotnet ef migrations list` muestra `InitialCreate`.
3. `GET /health` → 200.
4. Login con rate limiter: tras 10 intentos en 1 minuto → 429.

## SPA

1. `npm run build` (o `pnpm build`) sin errores de TypeScript.
2. Flujo local: cargar JSON/carpeta → previsualizar/descargar sin backend.
3. Flujo conectado:
   - Login con usuario creado por el admin.
   - Ver listado de documentos guardados.
   - Abrir uno → vista previa del PDF (mismas plantillas).
   - `Actualizar` recarga el listado; `Salir` cierra sesión.

## Seguridad

1. Petición al backend desde un origen no permitido → bloqueada por CORS.
2. `GET /api/dte/{id}` de otro usuario → 404.
3. Logs del backend sin NIT/DUI/NRC ni códigos completos.

## Regresión

1. El flujo de la Etapa 1 permanece funcional (sin backend).
2. La generación de PDF mantiene las 4 plantillas (DTE-01 v2, DTE-03 v3/v4, DTE-05 v4).
