# Fase 02 — Autenticación y usuarios

## Objetivo

Añadir ASP.NET Core Identity + JWT: login/refresh/logout, alta de usuarios por administrador, roles `Admin`/`Usuario` y autorización por políticas. Los documentos quedan vinculados a un usuario (se usará en Fase 03).

## Entregables de código

| Ruta | Contenido |
|---|---|
| `TributoSV.Application/Auth/AuthDtos.cs` | `LoginRequest`, `RefreshRequest`, `TokenResponse` |
| `TributoSV.Application/Users/UserDtos.cs` | `UserDto`, `CreateUserRequest`, `UpdateRoleRequest` |
| `TributoSV.Application/Common/Interfaces/IIdentityService.cs` | Abstracción de identidad |
| `TributoSV.Application/Common/Interfaces/ICurrentUserService.cs` | Usuario actual |
| `TributoSV.Application/Auth/LoginRequestValidator.cs` + `Users/CreateUserRequestValidator.cs` | Validación FluentValidation |
| `TributoSV.Infrastructure/Identity/` | `ApplicationUser`, `ApplicationRole`, `JwtSettings`, `RefreshToken`, `IdentityService`, `CurrentUserService`, `IdentitySeeder` |
| `TributoSV.Infrastructure/Persistence/Configurations/RefreshTokenConfiguration.cs` | Tabla `refresh_tokens` |
| `TributoSV.Api/Controllers/AuthController.cs`, `UsersController.cs` | Endpoints |

## Decisiones

- **JWT Bearer** (access token 30 min por defecto) + **refresh token** persistido como **hash SHA-256** en `refresh_tokens` (nunca en claro), con rotación al refrescar.
- **Alta por administrador:** `POST /api/users` y `PATCH /api/users/{id}/role` requieren rol `Admin`.
- **Roles sembrados** al arranque (`Admin`, `Usuario`) y **administrador inicial opcional** vía `Admin:Email`/`Admin:Password`.
- **Contraseñas** con ASP.NET Core Identity (hash; `RequireUppercase/Lowercase/Digit`, longitud 8).
- Errores de credenciales → `UnauthorizedAccessException` → **401** (mapeado en el middleware).

## Configuración requerida

Sección `Jwt` (Issuer, Audience, Secret, AccessTokenMinutes, RefreshTokenDays). El `Secret` debe configurarse vía variable de entorno `Jwt__Secret` o User Secrets; **no** en `appsettings.json` versionado.

```powershell
dotnet user-secrets set "Jwt:Secret" "UNA_CLAVE_LARGA_Y_ALEATORIA" --project Backend/TributoSV.Api
$env:Admin__Email="admin@example.com"
$env:Admin__Password="UnaClaveSegura1"
```

## Criterios de aceptación

- [ ] `POST /api/auth/login` devuelve `{accessToken, refreshToken, expiresAt}`.
- [ ] `GET /api/users/me` con token devuelve el perfil; sin token → 401.
- [ ] `POST /api/users` sin rol Admin → 403.
- [ ] Las contraseñas se guardan con hash (no legibles en `asp_net_users`).
- [ ] El refresh token se guarda hasheado y se revoca/rota al refrescar.

## Detalle

- `01-identity-jwt.md` — flujo de tokens y almacenamiento.
- `02-endpoints-auth.md` — contrato de los endpoints.
- `03-roles-politicas.md` — roles, políticas y aislamiento.
