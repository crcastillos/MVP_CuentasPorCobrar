# Fase 02 · 01 — Identity y JWT

## Componentes

| Componente | Rol |
|---|---|
| `ApplicationUser` / `ApplicationRole` | `IdentityUser`/`IdentityRole` con `NombreCompleto` |
| `IdentityService` | Implementa `IIdentityService` con `UserManager`/`RoleManager` + emisión de tokens |
| `JwtSettings` | Config de emisión (Issuer, Audience, Secret, expiraciones) |
| `RefreshToken` | Entidad persistida (hash del token) |

## Flujo de login

1. `POST /api/auth/login` valida con `LoginRequestValidator`.
2. `IdentityService.LoginAsync` busca por email y valida contraseña con `CheckPasswordAsync`.
3. Emite access token (HMAC-SHA256, claims `sub`, `email`, `jti`, roles) y refresh token aleatorio (64 bytes base64).
4. Guarda **SHA-256(refresh)** en `refresh_tokens` con expiración (7 días por defecto).

## Flujo de refresh

1. `POST /api/auth/refresh` recibe el refresh token en claro.
2. Se busca por hash; se valida no revocado y no expirado.
3. Se **revoca** el anterior y se emiten tokens nuevos (rotación).

## Flujo de logout

1. `POST /api/auth/logout` (autenticado) revoca el refresh token enviado.

## Validación del access token

`AddJwtBearer` valida firma, emisor, audiencia y expiración. `sub` se mapea a `ClaimTypes.NameIdentifier`, usado por `CurrentUserService`.

## Seguridad

- El refresh token **nunca** se guarda en claro; solo su hash.
- `Secret` JWT fuera del repositorio (User Secrets / variable de entorno).
- Credenciales inválidas → 401 sin revelar si el email existe.
