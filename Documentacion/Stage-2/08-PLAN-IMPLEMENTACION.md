# 08 — Plan de implementación (Etapa 3, posterior)

> Secuencia recomendada para implementar el backend. **No se ejecuta en la Etapa 2.** Fases con dependencias, prioridades y criterios de aceptación.

## 0. Principio rector

Evolución incremental sin reescritura de la SPA. La SPA conserva la carga local y la generación de PDF; se le añade una capa de acceso a la API (`src/api/`) y contexto de autenticación. El backend es fuente de verdad para los documentos persistidos.

## 1. Fases

### Fase 0 — Fundaciones (P0)

**Alcance:** solución `Backend/`, proyectos Domain/Application/Infrastructure/Api, `AppDbContext`, entidades del modelo (`02-MODELO-DATOS.md`), migración inicial, configuración de PostgreSQL, middleware de excepciones y configuración de secretos.

**Dependencias:** decisión de motor (PostgreSQL), credenciales provistas por el administrador.

**Criterios de aceptación:**
- `npm run build` de la SPA sigue funcionando sin cambios (la SPA no se toca todavía).
- La API arranca, `/health` responde y `dotnet ef migrations add` genera el esquema de las 7 entidades de negocio + catálogos + usuarios/roles.
- Configuración lee la cadena de conexión desde variable de entorno/secretos (nunca hardcodeada).

### Fase 1 — Autenticación y usuarios (P0)

**Alcance:** Identity + JWT, login/refresh/logout, registro/alta según política, roles (Admin/Usuario), hash de contraseñas.

**Criterios:**
- Login devuelve access+refresh token; endpoints protegidos rechazan sin token (401) y con token ajeno (403).
- Passwords no legibles en BD.

### Fase 2 — Ingesta y consulta de documentos (P0)

**Alcance:** `POST /dte` (validación estructural en paridad con la SPA, `hash_sha256`, detección de duplicados, normalización en entidades + `json_original`), `GET /dte` (listado/filtros/paginación), `GET /dte/{id}`, `GET /dte/{id}/json`, `DELETE /dte/{id}`.

**Criterios:**
- Un JSON válido de las 4 combinaciones se ingiere y se recupera íntegro desde `/json` sin alteraciones (`hash` estable).
- Filtros por `usuario_id` garantizan aislamiento; un usuario no ve documentos de otro.
- Duplicado por `codigo_generacion`/`hash` se gestiona según política (409 o idempotente).

### Fase 3 — Integración con la SPA (P0/P1)

**Alcance:** en la SPA, añadir `src/api/` (cliente fetch con token), contexto de autenticación y modo "conectado" que lista documentos persistidos, permite cargar uno y regenera el PDF con las plantillas existentes (sin reescribir `@react-pdf`).

**Criterios:**
- El flujo actual (local, sin backend) sigue funcionando.
- El flujo conectado: login → listar → seleccionar → `GET /dte/{id}/json` → `generarPdf` (mismas plantillas) → vista previa/descarga/impresión.
- Sin credenciales de BD en el frontend; solo token de acceso.

### Fase 4 — Catálogos (P1)

**Alcance:** tablas de catálogos, `GET /catalogos/*`, importación por lotes (admin) con diferenciación y trazabilidad.

**Criterios:**
- Los catálogos se consultan y coinciden con los datos actuales de `src/lib/catalogs/index.ts`.
- La importación detecta nuevos/modificados/eliminados y no rompe FK (marca inactivos).
- Proceso idempotente.

### Fase 5 — Endurecimiento (P1)

**Alcance:** rate limiting, redacción de PII en logs, CORS restringido, HSTS, política de retención/eliminación, respaldos cifrados, tests.

**Criterios:**
- Logs no contienen NIT/DUI/NRC ni `numeroControl`/`codigoGeneracion` completos.
- Borrado de documento elimina hijos en cascada; respaldo restaurable.

## 2. Dependencias entre fases

```
F0 ─▶ F1 ─▶ F2 ─▶ F3 ─▶ F4 ─▶ F5
           (F4 puede paralelizarse con F2/F3)
```

## 3. Prioridades

- **P0 (núcleo):** F0, F1, F2, F3.
- **P1 (complemento):** F4, F5.

## 4. Criterios de aceptación transversales

1. La SPA existente no se rompe y no requiere reescritura.
2. La generación de PDF sigue las reglas actuales (plantillas `@react-pdf/renderer`).
3. Aislamiento de datos por usuario en toda operación de documentos.
4. Ningún secreto (cadena de conexión, clave JWT) en el repositorio.
5. Esquema de BD coherente con `02-MODELO-DATOS.md` y `09-DIAGRAMA-ER.md`.

## 5. Riesgos de implementación

1. **Divergencia de validación** SPA vs. backend → centralizar reglas y cubrirlas con pruebas de paridad.
2. **Mapeo de `jsonb`** y campos nulos → definir convenciones de serialización antes de codificar.
3. **Fuente oficial de catálogos no verificada** → confirmar antes de F4.
4. **Verificación de firma electrónica** sin algoritmo/llaves del MH → diferir, no bloquear F2.
