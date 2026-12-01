# Fase 05 — Integración con la SPA y endurecimiento

## Objetivo

Añadir un modo "conectado" a la SPA (login → listar → abrir → regenerar PDF) sin reescribir el flujo local existente, y endurecer el backend (CORS, rate limiting, sin PII en logs).

## Entregables de código

| Ruta | Contenido |
|---|---|
| `src/api/client.ts` | Cliente fetch con token + `VITE_API_URL` |
| `src/api/auth.ts` | `login`, `logout` |
| `src/api/dte.ts` | `listDocuments`, `getDocumentJson` |
| `src/auth/AuthContext.tsx` | Contexto de autenticación (token en memoria) |
| `src/components/ConnectedPanel.tsx` | Login + listado + vista previa |
| `src/main.tsx` | Envuelve la app en `AuthProvider` |
| `src/App.tsx` | Renderiza `ConnectedPanel` (cambio mínimo) |
| `.env.example` | `VITE_API_URL` |
| `TributoSV.Api/Program.cs` | CORS + rate limiting |
| `TributoSV.Api/Controllers/AuthController.cs` | `[EnableRateLimiting("auth")]` en login |

## Decisiones

- **El flujo local (Etapa 1) se mantiene intacto.** El modo conectado es un panel adicional.
- **PDF sigue generándose en el cliente:** al abrir un documento guardado se descarga el JSON (`GET /dte/{id}/json`) y se reutilizan `validarEstructuraDte` + `useGeneratedPdf` + `PdfPreview` (plantillas actuales).
- **Token en memoria** (sin `localStorage`): recargar la página exige re-login; evita persistencia XSS del token (trade-off documentado).
- **CORS** restringido a orígenes configurados (`Cors:Origins`, por defecto `http://localhost:5173`).
- **Rate limiting** en login (10 req/min por defecto).

## Configuración

Crear `.env` desde el ejemplo y ajustar la URL del backend:

```bash
cp .env.example .env   # VITE_API_URL=http://localhost:5000
```

Ejecutar el backend y la SPA (puertos 5000 y 5173 respectivamente).

## Criterios de aceptación

- [ ] El flujo local (carga de JSON/carpeta) sigue funcionando sin backend.
- [ ] Login → listado de documentos guardados → abrir uno → vista previa/descarga/impresión del PDF.
- [ ] Logout limpia la sesión; sin credenciales de BD en el frontend.
- [ ] CORS permite solo el origen de la SPA; login limitado por rate limiter.
- [ ] Logs del backend no contienen NIT/DUI/NRC ni `numeroControl`/`codigoGeneracion` completos.

## Detalle

- `01-cliente-api-spa.md`
- `02-modo-conectado.md`
- `03-endurecimiento.md`
- `04-pruebas-aceptacion.md`
