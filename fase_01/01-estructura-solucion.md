# Fase 01 · 01 — Estructura de la solución

## Proyectos

| Proyecto | Rol | Depende de |
|---|---|---|
| `TributoSV.Domain` | Entidades, enums, excepciones de dominio. Sin dependencias externas. | — |
| `TributoSV.Application` | Interfaces (`IAppDbContext`), casos de uso, DTOs, validación. | Domain |
| `TributoSV.Infrastructure` | EF Core (`AppDbContext`), configuraciones, Identity, JWT (Fase 02), catálogos. | Application, Domain |
| `TributoSV.Api` | Host web, controladores, middleware, `Program.cs`. | Application, Infrastructure |

## Regla de dependencia

Las capas interiores no conocen las exteriores. `Domain` no referencia EF Core ni ASP.NET; `Application` depende solo de `Domain` y de interfaces; `Api` compone todo.

## Paquetes principales

| Paquete | Versión | Proyecto |
|---|---|---|
| Microsoft.EntityFrameworkCore | 10.0.0 | Application, Infrastructure |
| Npgsql.EntityFrameworkCore.PostgreSQL | 10.0.0 | Infrastructure |
| EFCore.NamingConventions | 10.0.0 | Infrastructure |
| Microsoft.AspNetCore.Identity.EntityFrameworkCore | 10.0.0 | Infrastructure |
| Microsoft.AspNetCore.Authentication.JwtBearer | 10.0.0 | Infrastructure (Fase 02) |
| FluentValidation / DI | 12.0.0 | Application (+ Api) |
| Microsoft.EntityFrameworkCore.Design | 10.0.1 | Api |
| OpenAPI (integrado en .NET 10) | — | Api |

> Si `dotnet restore` falla por una versión concreta, ejecutar `dotnet add package <nombre>` en el proyecto correspondiente para tomar la última compatible con .NET 10.

## Creación de la solución (opcional)

```bash
cd Backend
dotnet new sln -n TributoSV
dotnet sln add TributoSV.Domain TributoSV.Application TributoSV.Infrastructure TributoSV.Api
```

También es posible compilar sin solución:

```bash
dotnet build Backend/TributoSV.Api
```
