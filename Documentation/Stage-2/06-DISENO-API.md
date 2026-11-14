# 06 — Componentes funcionales y diseño preliminar de la API

> Contrato funcional de alto nivel (Etapa 2). No se define código; se establecen componentes, operaciones, endpoints, dependencias, reglas de seguridad y prioridades.

## 1. Componentes funcionales

| # | Componente | Responsabilidad | Dependencias | Entidades | Prioridad |
|---|---|---|---|---|---|
| 1 | Autenticación | Login, refresh, logout, emisión de JWT | Identity/JWT | Usuario, Rol | P0 |
| 2 | Gestión de usuarios | Registro y administración de cuentas/roles | Auth | Usuario, Rol | P1 |
| 3 | Gestión de documentos DTE | Ingesta/importación de JSON, validación, normalización, persistencia | Catálogos, validación | Documento, Emisor, Receptor, Item, Tributo, Pago, Relacionado | P0 |
| 4 | Consulta y listado | Listar/filtrar/paginar documentos del usuario | — | Documento (+ partes) | P0 |
| 5 | Recuperación | Obtener un documento, su JSON original y su detalle | — | Documento (+ hijos) | P0 |
| 6 | Generación/recuperación PDF | Proveer el JSON para que la SPA regenere el PDF (render permanece en cliente) | Recuperación | Documento | P1 |
| 7 | Gestión de catálogos | Consulta pública de catálogos | — | Catálogos | P1 |
| 8 | Importación/actualización de catálogos | Proceso por lotes descargado/validado (admin) | Catálogos | Catálogos | P1 |
| 9 | Validación de documentos | Reglas estructurales y de duplicados (paridad SPA) | — | Documento | P0 (interno a #3) |

## 2. Propuesta preliminar de endpoints

Base: `/api`. Autenticación por `Authorization: Bearer <jwt>`. Formato JSON. Errores como `ProblemDetails`.

### 2.1 Autenticación y usuarios

| Método | Ruta | Descripción | Seguridad |
|---|---|---|---|
| POST | `/auth/login` | Autentica y devuelve access + refresh token | Pública (rate limited) |
| POST | `/auth/refresh` | Renueva access token con refresh token | Refresh token |
| POST | `/auth/logout` | Revoca la sesión | Autenticada |
| POST | `/auth/register` | Alta de usuario (si aplica) | Pública o admin (pendiente) |
| GET | `/users/me` | Perfil del usuario actual | Autenticada |
| GET | `/users` | Listar usuarios | Admin |
| PATCH | `/users/{id}/role` | Cambiar rol | Admin |

### 2.2 Documentos DTE

| Método | Ruta | Descripción | Seguridad |
|---|---|---|---|
| POST | `/dte` | Ingiere un JSON (≤ 6 MB), valida y persiste | Autenticada |
| GET | `/dte` | Lista documentos del usuario con filtros y paginación | Autenticada |
| GET | `/dte/{id}` | Obtiene resumen + detalle normalizado | Autenticada (propietario) |
| GET | `/dte/{id}/json` | Devuelve el JSON original (`json_original`) | Autenticada (propietario) |
| GET | `/dte/{id}/pdf` | *(opcional)* PDF cacheado si se implementa server-side; en MVP no aplica | Autenticada |
| DELETE | `/dte/{id}` | Elimina el documento (política de retención) | Autenticada (propietario) |

**Filtros sugeridos para `GET /dte`:** `tipoDte`, `version`, `fechaDesde`, `fechaHasta`, `emisor`, `receptor`, `numeroControl`, `codigoGeneracion`, `pagina`, `tamanoPagina`, `orden`.

### 2.3 Catálogos

| Método | Ruta | Descripción | Seguridad |
|---|---|---|---|
| GET | `/catalogos` | Lista de catálogos disponibles | Autenticada |
| GET | `/catalogos/{nombre}` | Devuelve un catálogo (activos) | Autenticada |
| POST | `/catalogos/importar` | Inicia/ejecuta importación por lote | Admin |

## 3. Reglas de seguridad por operación

- **Propiedad:** todas las operaciones sobre `/dte/{id}` verifican `documento.usuario_id == usuario_autenticado.id` (o rol admin si la política lo permite).
- **Validación de entrada:** el JSON se valida antes de tocar la BD; tamaño ≤ 6 MB; `Content-Type: application/json`.
- **Idempotencia/duplicados:** `POST /dte` detecta `codigo_generacion` duplicado (y/o `hash_sha256`) y devuelve 409 o reutiliza el existente según política.
- **Catálogos:** lectura autenticada; escritura/importación solo admin.
- **Rate limiting:** en login, registro e ingesta.

## 4. Contrato de datos (resumen)

- `POST /dte` acepta el JSON DTE tal cual (o un envoltorio `{ "archivo": "...", "contenido": {...} }`); el diseño exacto del DTO se fija en implementación.
- Respuestas de documentos incluyen: `id`, `tipoDte`, `version`, `numeroControl`, `codigoGeneracion`, `fechaEmision`, `emisor` (nombre/NIT), `receptor` (nombre/NIT/DUI), `totalPagar`, `montoTotalOperacion`, `estado`, `createdAt`.
- `GET /dte/{id}/json` devuelve el `json_original` íntegro para que la SPA regenere el PDF con las plantillas existentes.

## 5. Decisiones pendientes

1. Auto-registro abierto vs. alta por administrador.
2. Política de duplicados (409 vs. idempotente).
3. Si se cachea un PDF en el servidor (requiere renderizador .NET; no en el MVP).
