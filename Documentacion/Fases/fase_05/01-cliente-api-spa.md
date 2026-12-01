# Fase 05 · 01 — Cliente API en la SPA

## Archivos

- `src/api/client.ts`: `apiFetch<T>` envuelve `fetch`, añade `Authorization: Bearer`, parsea errores (`ProblemDetails`) y define `BASE_URL = VITE_API_URL ?? http://localhost:5000`.
- `src/api/auth.ts`: `login(email, password)` y `logout(refreshToken)`.
- `src/api/dte.ts`: `listDocuments()` y `getDocumentJson(id)`.

## Autenticación

`AuthContext` mantiene `email` y `refreshToken` en memoria (no en `localStorage`). El access token se guarda en un módulo (`client.ts`) y se inyecta en cada petición.

## Variables de entorno

| Variable | Descripción | Default |
|---|---|---|
| `VITE_API_URL` | URL base del backend | `http://localhost:5000` |

## Seguridad

- El token de acceso vive solo en memoria (se pierde al recargar).
- El frontend **no** conoce credenciales de base de datos, solo el JWT.
- Errores del backend se muestran como mensaje (`detail` de `ProblemDetails`).
