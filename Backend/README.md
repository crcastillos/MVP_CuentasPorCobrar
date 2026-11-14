# TributoSV · Backend (ASP.NET Core + EF Core + PostgreSQL)

Backend de la Etapa 2 del proyecto **Tributo SV DTE**. Implementa persistencia de DTE, autenticación (Identity + JWT), consulta de documentos y catálogos. La generación del PDF **permanece en el frontend** (`@react-pdf/renderer`).

## Requisitos

- .NET SDK **10** (LTS)
- PostgreSQL (la base de datos la crea el administrador)
- Herramienta EF: `dotnet tool install --global dotnet-ef`
- Node.js (solo para exportar el seed de catálogos)

## Estructura

```text
Backend/
├── TributoSV.Domain/         Entidades, enums, excepciones
├── TributoSV.Application/    Casos de uso, DTOs, validación, interfaces
├── TributoSV.Infrastructure/ EF Core, Identity, JWT, catálogos
├── TributoSV.Api/            Controladores, Program.cs, middleware
├── scripts/export-catalogs.mjs   Exporta catálogos de la SPA a seed/catalogs.json
└── seed/catalogs.json        (generado) datos de catálogos
```

## Configuración de secretos (no versionar)

`TributoSV.Api.csproj` ya incluye `<UserSecretsId>`, así que `dotnet user-secrets set` funciona sin `init`.

```powershell
cd Backend/TributoSV.Api

# Cadena de conexión PostgreSQL (solicitar al administrador)
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Host=localhost;Port=5432;Database=tributo_sv;Username=postgres;Password=TU_PASSWORD"

# Clave JWT (aleatoria, larga)
dotnet user-secrets set "Jwt:Secret" "UNA_CLAVE_LARGA_Y_ALEATORIA"

# (Opcional) administrador inicial
dotnet user-secrets set "Admin:Email" "admin@example.com"
dotnet user-secrets set "Admin:Password" "UnaClaveSegura1"
```

> Alternativa: variables de entorno `ConnectionStrings__DefaultConnection`, `Jwt__Secret`, `Admin__Email`, `Admin__Password`.

## Construcción, migración y arranque

```powershell
cd Backend

# 0. Crear la solución (una sola vez; necesaria para `dotnet restore` sin argumentos)
dotnet new sln -n TributoSV
dotnet sln add TributoSV.Domain TributoSV.Application TributoSV.Infrastructure TributoSV.Api

# 1. Restaurar y compilar
dotnet restore
dotnet build

# 2. Migración inicial (no requiere BD)
dotnet ef migrations add InitialCreate --project TributoSV.Infrastructure --startup-project TributoSV.Api

# 3. Aplicar el esquema (REQUIERE la BD creada y la cadena real)
dotnet ef database update --project TributoSV.Infrastructure --startup-project TributoSV.Api

# 4. Exportar y sembrar catálogos (una vez)
node scripts/export-catalogs.mjs

# 5. Ejecutar la API
dotnet run --project TributoSV.Api
```

- OpenAPI (Development): `http://localhost:5000/openapi/v1.json` (sin UI; el JSON describe los endpoints)
- Health: `GET /health`
- Puertos: perfil `http` = `5000`, perfil `https` = `5000/5001` (ver `Properties/launchSettings.json`)

## Endpoints

| Grupo | Rutas | Auth |
|---|---|---|
| Auth | `POST /api/auth/login`, `/refresh`, `/logout` | pública (login/refresh) |
| Usuarios | `GET /api/users`, `POST /api/users`, `PATCH /api/users/{id}/role`, `GET /api/users/me` | Admin (alta/roles) |
| Documentos | `POST /api/dte`, `GET /api/dte`, `GET /api/dte/{id}`, `GET /api/dte/{id}/json`, `DELETE /api/dte/{id}` | Bearer |
| Catálogos | `GET /api/catalogos`, `GET /api/catalogos/{nombre}`, `POST /api/catalogos/importar` | Bearer (importar = Admin) |

## Flujo de uso

1. Crear el primer `Admin` (vía `Admin:Email`/`Admin:Password`) o siembre manual.
2. `Admin` crea usuarios (`POST /api/users`).
3. El usuario sube un JSON DTE (`POST /api/dte`) y lo consulta/descarga.
4. La SPA (modo conectado) lista y reabre documentos; el PDF se genera en el cliente.

## Punto de solicitud de datos

**Cuando vayas a aplicar la migración inicial (paso 3), necesito la cadena de conexión** (o configúrala tú mismo con `user-secrets`). Sin ella, `database update` y el arranque fallarán.

## Documentación por fase

- `fase_01/` … `fase_05/` (en la raíz del repositorio)
- `Documentation/Stage-2/` (diseño de referencia)
