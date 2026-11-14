# 04 — Arquitectura del backend

> Propuesta de diseño (Etapa 2). No se implementa ni se crea ningún proyecto en esta fase.

## 1. Enfoque

Backend **ASP.NET Core Web API** con **Clean Architecture**, principios **SOLID**, **inyección de dependencias**, **DTOs**, **validación**, **servicios de aplicación** y **Entity Framework Core**. Se evita sobre-ingeniería: no se introducen capas ni patrones que no aporten valor al alcance (por ejemplo, no se crea un "repository genérico" redundante sobre el `DbContext` de EF Core, que ya implementa Unit of Work + repositorios).

## 2. Estructura de proyectos propuesta

```text
TributoSV/
├── Frontend/                 # SPA existente (React/Vite) — no se modifica en esta etapa
├── Backend/
│   ├── TributoSV.Api/            # Host web, controladores, middleware, DI
│   ├── TributoSV.Application/    # Casos de uso, DTOs, validación, interfaces
│   ├── TributoSV.Domain/         # Entidades, value objects, enums, excepciones
│   └── TributoSV.Infrastructure/ # EF Core, persistencia, catálogos, seguridad
├── Database/                 # Scripts/migraciones (generados por EF Core)
└── Documentation/            # Esta documentación (Stage-2)
```

## 3. Responsabilidad y dependencias de cada capa

| Proyecto | Responsabilidad | Depende de |
|---|---|---|
| `TributoSV.Domain` | Entidades de negocio (Documento, Emisor, Receptor, líneas, tributos, pagos, relacionados, usuario, rol), value objects, enums (`EstadoDocumento`), excepciones de dominio. Sin dependencias externas. | — |
| `TributoSV.Application` | Casos de uso/servicios de aplicación, **DTOs** de entrada/salida, interfaces de persistencia y de servicios externos, validación (FluentValidation), mapeo. | `Domain` |
| `TributoSV.Infrastructure` | `AppDbContext` (EF Core), configuraciones de entidad (Fluent API), migraciones, implementación de interfaces de persistencia, cliente de importación de catálogos, autenticación/JWT, hashing, reloj. | `Application`, `Domain` |
| `TributoSV.Api` | Controladores (delgados), `Program.cs` (registro de DI), middleware (excepciones, autenticación, CORS), configuración, Swagger/OpenAPI. | `Application`, `Infrastructure` |

**Regla de dependencia:** las capas interiores no conocen las exteriores. `Domain` no referencia EF Core ni ASP.NET; `Application` depende solo de `Domain` y de interfaces; `Infrastructure` implementa las interfaces; `Api` compone todo.

## 4. Ubicación de los elementos clave

- **Entidades:** `Domain/Entities/`. Clases POCO que modelan el resultado del §2 de `02-MODELO-DATOS.md` (Documento, Emisor, Receptor, DocumentoItem, DocumentoTributo, DocumentoPago, DocumentoRelacionado, Usuario, Rol, más entidades de catálogo).
- **Interfaces de persistencia:** `Application/Common/Interfaces/`. Por ejemplo `IAppDbContext` (o interfaces de repositorio específicas solo donde haya lógica de consulta compleja) y `ICatalogoImportService`.
- **Servicios de aplicación:** `Application/Documents/`, `Application/Catalogos/`, `Application/Users/`, `Application/Auth/`. Cada caso de uso recibe un comando/consulta (DTO) y devuelve un resultado/DTO.
- **DTOs:** `Application/*/Dtos/` (request/response). Nunca se exponen entidades del dominio directamente.
- **Validación:** `Application/*/Validators/` con FluentValidation (`AbstractValidator<TCommand>`).
- **Configuración EF Core:** `Infrastructure/Persistence/Configurations/` (IEntityTypeConfiguration por entidad) y `AppDbContext`.
- **Registro de dependencias:** `Infrastructure/DependencyInjection.cs` y `Api/Program.cs`.

## 5. Decisiones de diseño y justificación

### 5.1 DTOs y separación dominio/presentación

- El `json_original` y las columnas normalizadas se modelan en el dominio; los controladores devuelven DTOs que pueden incluir el JSON bajo demanda (`GET /dte/{id}/json`).
- La ingesta recibe el JSON como `JsonDocument`/`JsonElement` o `string` validado, y el servicio de aplicación lo normaliza (pobla entidades + `json_original`).

### 5.2 Repositorios

- **No** se crea un repositorio genérico: EF Core `DbSet` ya lo es. Se usan consultas LINQ sobre `IAppDbContext`.
- Se justifica una interfaz de repositorio **solo** para consultas agregadas/reutilizables (p. ej., `IDocumentoQuery` con filtros, paginación y búsqueda de duplicados por `hash_sha256`).

### 5.3 Validación

- Validación estructural del DTE en el backend (paridad con `dteValidation.ts` de la SPA) mediante un servicio de dominio/validador que produce los mismos hallazgos.
- Validación de entrada HTTP con FluentValidation (tipos, rangos, longitud, archivo JSON válido, tamaño ≤ 6 MB).
- Reglas de negocio (duplicados por `codigo_generacion`, plantilla soportada) en el servicio de aplicación.

### 5.4 Manejo de errores

- Middleware global de excepciones que convierte `ValidationException` (400), `NotFoundException` (404), `ForbiddenAccessException` (403) y errores no controlados (500, sin stack trace al cliente, con identificador de correlación en el log).
- Resultado uniforme: `ProblemDetails` (RFC 7807).

### 5.5 Inyección de dependencias

- Ciclo de vida: `DbContext`/scoped; servicios de aplicación scoped; clientes de infraestructura singleton si son stateless; `IClock`, hashing, JWT config registrados en `Infrastructure`.
- Configuración vía `IOptions<T>` desde variables de entorno / gestor de secretos (ver `05-SEGURIDAD.md`).

## 6. Modelo de ingesta (paridad con la SPA)

Para no duplicar reglas ni divergir:

1. El API recibe el JSON (máx. 6 MB) y su nombre.
2. `Aplicación` valida estructura (misma lista de hallazgos que la SPA) y resuelve plantilla (`tipoDte`+`version`).
3. Calcula `hash_sha256` y rechaza duplicados (configurable: error o idempotente).
4. Normaliza en entidades + guarda `json_original`.
5. Devuelve el DTO del documento creado (incluye `codigoGeneracion`, totales, etc.).

La **generación de PDF permanece en el cliente** (ver `08-PLAN-IMPLEMENTACION.md` y `10-ARQUITECTURA-GENERAL.md`); el backend no reimplementa `@react-pdf/renderer`.

## 7. Stack backend propuesto

| Componente | Tecnología |
|---|---|
| Runtime | .NET (LTS vigente) / ASP.NET Core |
| ORM | Entity Framework Core (Npgsql si PostgreSQL) |
| Validación | FluentValidation |
| Auth | ASP.NET Core Identity + JWT Bearer (o alternativa documentada en `05-SEGURIDAD.md`) |
| Documentación | Swashbuckle / OpenAPI |
| Logging | ILogger + Serilog (opcional) |
| Mapas | Automapper (opcional) o mapeo manual |

*(La versión exacta de .NET y la elección final de librerías se confirman en la fase de implementación; ver `07-DECISIONES-TECNOLOGICAS.md`.)*
