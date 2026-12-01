# TributoSV · Backend (ASP.NET Core + EF Core + PostgreSQL)

Backend de **Tributo SV DTE**. Implementa persistencia de DTE, autenticación (Identity + JWT), consulta de documentos, catálogos y **condiciones de pago** (contado/crédito, vencimiento y filtros). La generación del PDF **permanece en el frontend** (`@react-pdf/renderer`).

## Requisitos

- .NET SDK **10** (LTS)
- PostgreSQL (la base de datos la crea el administrador)
- Herramienta EF: `dotnet tool install --global dotnet-ef`
- Node.js (para las herramientas de catálogos)

## Estructura

```text
Backend/
├── TributoSV.Domain/         Entidades, enums, excepciones y reglas de vencimiento
├── TributoSV.Application/    Casos de uso, DTOs, validación, interfaces
├── TributoSV.Infrastructure/ EF Core, Identity, JWT, catálogos, migraciones
├── TributoSV.Api/            Controladores, Program.cs, middleware
├── TributoSV.Tests/          Pruebas unitarias xUnit (fechas y validadores)
├── scripts/                  Herramientas de exportación e importación de catálogos
└── seed/catalogs.json        Datos iniciales de catálogos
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

# 1. Restaurar y compilar
dotnet restore TributoSV.slnx
dotnet build TributoSV.slnx

# 2. Aplicar las migraciones versionadas a la base de datos creada
dotnet ef database update --project TributoSV.Infrastructure --startup-project TributoSV.Api

# 3. Ejecutar la API
dotnet run --project TributoSV.Api
```

- OpenAPI (Development): `http://localhost:5000/openapi/v1.json` (sin UI; el JSON describe los endpoints)
- Health: `GET /health`
- Puertos: perfil `http` = `5000`, perfil `https` = `5000/5001` (ver `Properties/launchSettings.json`)

## Endpoints

| Grupo | Rutas | Auth |
|---|---|---|
| Auth | `POST /api/auth/login`, `/refresh`, `/logout`, `/otp`, `/login-otp`, `/captcha`, `/password/*` | pública |
| Sesión | `GET /api/auth/session` (expiración access/refresh) | Bearer |
| Usuarios | `GET /api/users`, `POST /api/users`, `PATCH /api/users/{id}/role`, `GET /api/users/me` | Admin (alta/roles) |
| Documentos | `POST /api/dte`, `GET /api/dte`, `GET /api/dte/{id}`, `GET /api/dte/{id}/json`, `DELETE /api/dte/{id}` | Bearer |
| Condición de pago | `POST /api/dte/{id}/condicion-pago` (asignación inicial), `PUT /api/dte/{id}/condicion-pago` (solo vencimiento de crédito) | Bearer |
| Catálogos | `GET /api/catalogos`, `GET /api/catalogos/{nombre}`, `POST /api/catalogos/importar` | Bearer (importar = Admin) |

## Flujo de uso

1. Crear el primer `Admin` (vía `Admin:Email`/`Admin:Password`) o siembre manual.
2. `Admin` crea usuarios (`POST /api/users`).
3. El usuario envía un DTE con su condición de pago (`POST /api/dte`) y lo consulta/descarga. La condición es obligatoria en el sobre; el JSON original se conserva sin campos administrativos.
4. La SPA (modo conectado) lista y reabre documentos; el PDF se genera en el cliente.
5. Si un documento histórico no tiene condición, se le asigna con `POST /api/dte/{id}/condicion-pago`. El vencimiento de un crédito se modifica con `PUT /api/dte/{id}/condicion-pago`.

## Condiciones de pago

`POST /api/dte` recibe un sobre:

```json
{
  "documento": { "...JSON original..." },
  "condicionPago": "CREDITO",
  "modalidad": "DIAS",
  "diasCredito": 30
}
```

- `condicionPago`: `CONTADO` o `CREDITO` (obligatoria).
- `modalidad`: `DIAS` o `FECHA` (solo crédito).
- `DIAS`: `diasCredito` entero positivo; se calcula el vencimiento desde `identificacion.fecEmi`.
- `FECHA`: `fechaVencimiento` `YYYY-MM-DD` posterior a la emisión.
- `CONTADO`: sin fecha ni días; no registra un pago.

`GET /api/dte` agrega los filtros `condicionPago` (`CONTADO`, `CREDITO`, `PENDIENTE`), `vencimientoDesde` y `vencimientoHasta`, manteniendo `page`, `pageSize`, orden y filtros existentes. Las respuestas incluyen `condicionPago`, `fechaVencimiento` y `diasCredito`.

Consulta los detalles en [API y migración](Condiciones-Pago/02-API-Y-MIGRACION.md).

## Pruebas y documentación

- Ejecuta `dotnet test TributoSV.slnx` desde `Backend`.
- [Historial de implementación](Fases/fase_01/00-resumen.md)
- [Diseño de referencia](Stage-2/10-ARQUITECTURA-GENERAL.md)
- [Análisis de condiciones de pago](Condiciones-Pago/01-ANALISIS-Y-DISENO.md)
