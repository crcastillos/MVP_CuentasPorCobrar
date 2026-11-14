# 10 — Arquitectura general y flujo de comunicación

> Vista de conjunto de la solución objetivo (Etapa 2) y cómo evoluciona la SPA existente sin reescribirla.

## 1. Arquitectura general

```mermaid
flowchart LR
    U[Usuario] --> SPA[SPA React + TS + Vite]
    SPA -->|HTTPS + JWT| API[ASP.NET Core Web API]
    API --> APP[Aplicación: casos de uso, DTOs, validación]
    APP --> DOM[Domínio: entidades y reglas]
    APP --> INFRA[Infraestructura: EF Core, catálogos, JWT]
    INFRA --> DB[(PostgreSQL 16 · JSONB)]
```

```mermaid
flowchart TB
    subgraph Frontend["Frontend (existente, sin reescritura)"]
        A1[UploadPanel · local]
        A2[useDteWorkspace · local]
        A3[src/api/ · NUEVO cliente API]
        A4[AuthContext · NUEVO]
        A5[pdf/generate.tsx · plantillas actuales]
    end
    subgraph Backend["Backend ASP.NET Core"]
        B1[Controllers]
        B2[Application Services]
        B3[Domain]
        B4[EF Core / Npgsql]
    end
    subgraph Datos["Datos"]
        C1[(PostgreSQL)]
    end
    A1 --> A2 --> A5
    A4 --> A3 -->|HTTPS| B1
    B1 --> B2 --> B3
    B2 --> B4 --> C1
    A3 --> A5
```

## 2. Flujos de comunicación

### 2.1 Flujo local (Etapa 1, se conserva)

```mermaid
sequenceDiagram
    participant U as Usuario
    participant S as SPA (local)
    U->>S: Selecciona JSON/carpeta
    S->>S: Valida y lee estructura
    S->>S: Genera PDF (react-pdf + QR)
    S-->>U: Vista previa / descarga / impresión
```

Sin red, sin persistencia. No cambia.

### 2.2 Flujo conectado (Etapa 2)

```mermaid
sequenceDiagram
    participant U as Usuario
    participant S as SPA
    participant A as API
    participant D as PostgreSQL

    U->>S: Login (credenciales)
    S->>A: POST /auth/login
    A-->>S: access + refresh token

    U->>S: Sube JSON de DTE
    S->>A: POST /dte (Bearer, JSON ≤ 6 MB)
    A->>A: Valida estructura + hash + duplicados
    A->>A: Normaliza entidades + json_original
    A->>D: Persiste
    A-->>S: DTO del documento

    U->>S: Listar documentos
    S->>A: GET /dte (filtros + paginación)
    A-->>S: Lista (solo del usuario)

    U->>S: Abrir documento
    S->>A: GET /dte/{id}/json
    A-->>S: json_original
    S->>S: generarPdf(json) con plantillas actuales
    S-->>U: Vista previa / descarga / impresión
```

## 3. Coexistencia de responsabilidades

| Responsabilidad | Etapa 1 (hoy) | Etapa 2 (objetivo) |
|---|---|---|
| Carga de JSON | Frontend (local) | Frontend (local) **y** envío al backend |
| Validación de documentos | Frontend | Frontend (UX) **+** backend (autoridad) |
| Generación de PDF | Frontend | **Frontend** (sin cambios) |
| Almacenamiento | Ninguno | Backend (PostgreSQL) |
| Consulta de documentos | Ninguna | Backend (API) + frontend (listado) |
| Catálogos | Datos estáticos en `src/lib/catalogs` | Backend (tablas maestras) + API |

**Conclusión:** el backend asume persistencia, consulta y autoridad de validación; el frontend conserva la experiencia local y toda la generación de PDF. No hay reescritura de la SPA; solo se añade `src/api/` y un contexto de autenticación.

## 4. Decisiones de arquitectura clave

1. **Backend = fuente de verdad de datos**; la SPA sigue siendo la fuente de la representación gráfica.
2. **Un solo origen de validación** (reglas de estructura) compartido conceptualmente, con pruebas de paridad SPA/backend.
3. **PDF no se reimplementa en .NET** (evita portar `@react-pdf/renderer` y mantiene la fidelidad ya validada).
4. **Aislamiento por usuario** en la capa de datos (`usuario_id`) y en la API.
