# Fase 05 · 02 — Modo conectado (coexistencia con el flujo local)

## Arquitectura de la SPA

```text
Usuario
   │
   ├─► Flujo local (sin cambios): UploadPanel → useDteWorkspace → useGeneratedPdf → PdfPreview
   │
   └─► Flujo conectado (nuevo): ConnectedPanel → api/dte → GET /dte/{id}/json
                                                         → validarEstructuraDte → useGeneratedPdf → PdfPreview
```

## Componente `ConnectedPanel`

1. Sin sesión → formulario de login.
2. Con sesión → lista documentos guardados (vía `GET /api/dte`).
3. Al abrir un ítem → `GET /api/dte/{id}/json` → valida estructura (paridad) → genera el PDF con las plantillas existentes → `PdfPreview`.

## Responsabilidades

| Responsabilidad | Local | Conectado |
|---|---|---|
| Validación de estructura | `dteValidation.ts` (cliente) | Backend (autoridad) + revalidación cliente |
| Generación de PDF | Cliente | Cliente (sin cambios) |
| Persistencia | Ninguna | Backend |
| Consulta | Ninguna | Backend (API) |

No se reescribió `App.tsx`; solo se añadió `<ConnectedPanel />` y se envolvió la app en `AuthProvider`.
