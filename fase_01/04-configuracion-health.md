# Fase 01 · 04 — Configuración, secretos y verificación

## Cadena de conexión

Fuentes de configuración (en orden de precedencia, ASP.NET Core):

1. Variables de entorno: `ConnectionStrings__DefaultConnection`
2. User Secrets (desarrollo): `dotnet user-secrets set "ConnectionStrings:DefaultConnection" "<cadena>" --project TributoSV.Api`
3. `appsettings.json` (viene con valor vacío; **no** colocar credenciales reales aquí)

Ejemplo de cadena Npgsql:

```text
Host=localhost;Port=5432;Database=tributo_sv;Username=postgres;Password=TU_PASSWORD
```

## Arranque y verificación

```bash
cd Backend/TributoSV.Api
dotnet run
```

Verificar:

- `GET https://localhost:7xxx/health` → `200 {"status":"ok"}` (el puerto lo indica la consola; por defecto ASP.NET usa 5000/5001 o el de `launchSettings`).
- OpenAPI (Development): `http://localhost:5000/openapi/v1.json` (documento JSON; no incluye UI).

## Middleware de excepciones

`ExceptionHandlingMiddleware` convierte:

| Excepción | Código |
|---|---|
| `FluentValidation.ValidationException` | 400 |
| `NotFoundException` | 404 |
| `DuplicateDteException` | 409 |
| Otros | 500 (sin stack trace al cliente) |

Respuesta uniforme `application/problem+json`.

## Punto de solicitud de datos

**Fin de Fase 01:** pedir al usuario la cadena de conexión (y confirmación de la BD creada) para ejecutar `dotnet ef database update` y validar `/health`.
