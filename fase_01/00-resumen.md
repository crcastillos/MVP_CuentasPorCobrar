# Fase 01 — Fundaciones del backend

## Objetivo

Crear la solución .NET 10 (Clean Architecture, 4 proyectos), el modelo EF Core de las 7 entidades de negocio + catálogos + usuarios/roles, la configuración de PostgreSQL, la migración inicial y el middleware de excepciones. Al final, la API arranca, expone `/health` y tiene listo el esquema para `dotnet ef`.

## Entregables de código

| Ruta | Contenido |
|---|---|
| `Backend/Directory.Build.props` | TargetFramework `net10.0`, nullable, implicit usings |
| `Backend/TributoSV.Domain/` | Entidades POCO, `EstadoDocumento`, excepciones |
| `Backend/TributoSV.Application/` | `IAppDbContext` + `AddApplication` (registro de validadores) |
| `Backend/TributoSV.Infrastructure/` | `AppDbContext`, `DesignTimeDbContextFactory`, configuraciones EF, `AddInfrastructure` |
| `Backend/TributoSV.Api/` | `Program.cs`, `appsettings*.json`, middleware de excepciones |

## Decisiones tomadas en esta fase

- **Núcleo normalizado + JSONB** según `02-MODELO-DATOS.md`: `json_original` (jsonb, obligatorio) + `hash_sha256`; `extension`, `apendice`, `otros_documentos`, `venta_tercero` y `tributos` del ítem en columnas `jsonb` (texto JSON).
- **Sin herencia EF para catálogos:** entidades independientes (una tabla por catálogo) para evitar riesgos de mapeo; configuradas por `CatalogoConfigurations.Apply`.
- **Naming snake_case** vía `EFCore.NamingConventions` (`UseSnakeCaseNamingConvention()`).
- **Sin FK a catálogos en el MVP:** los códigos (departamento, municipio, unidad, tributo, etc.) se guardan como texto; las FK a catálogos se postergan (ver `03-nota` en Fase 04). Las FK sí se aplican a `documentos→emisores/receptores/usuario` y a los detalles con borrado en cascada.
- **`IDesignTimeDbContextFactory`** para que `dotnet ef` funcione sin ejecutar la app.

## Punto de solicitud de datos

Al final de esta fase se requiere la **cadena de conexión de PostgreSQL** (y la BD creada) para ejecutar `dotnet ef database update` (ver `03-migracion-inicial.md`).

## Criterios de aceptación

- [ ] `dotnet restore` y `dotnet build` sin errores (desde `Backend/TributoSV.Api`).
- [ ] `dotnet ef migrations add InitialCreate` genera la migración de las 19 tablas.
- [ ] `dotnet ef database update` aplica el esquema en PostgreSQL.
- [ ] `dotnet run` levanta la API y `GET /health` responde `200 {status: ok}`.
- [ ] La cadena de conexión se lee de configuración/entorno (no hardcodeada en el código).

## Detalle

- `01-estructura-solucion.md` — proyectos y capas.
- `02-entidades-ef.md` — correspondencia entidad ↔ JSON y tipos.
- `03-migracion-inicial.md` — comandos paso a paso.
- `04-configuracion-health.md` — configuración, secretos y verificación.
