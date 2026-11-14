# Fase 02 · 02 — Endpoints de autenticación y usuarios

Base: `/api`. Autenticación por `Authorization: Bearer <accessToken>`.

## Auth

| Método | Ruta | Auth | Descripción | Respuesta |
|---|---|---|---|---|
| POST | `/auth/login` | Pública | Login | `200 TokenResponse` / `401` |
| POST | `/auth/refresh` | Pública | Renovar tokens | `200 TokenResponse` / `401` |
| POST | `/auth/logout` | Bearer | Revoca refresh token | `204` |

`TokenResponse`: `{ "accessToken": string, "refreshToken": string, "expiresAt": DateTimeOffset }`

## Users

| Método | Ruta | Auth | Descripción | Respuesta |
|---|---|---|---|---|
| GET | `/users/me` | Bearer | Perfil actual | `200 UserDto` |
| GET | `/users` | Admin | Listar usuarios | `200 UserDto[]` |
| POST | `/users` | Admin | Crear usuario | `201 UserDto` |
| PATCH | `/users/{id}/role` | Admin | Cambiar rol | `200 UserDto` |

`UserDto`: `{ "id": string, "email": string, "nombreCompleto": string?, "roles": string[] }`

`CreateUserRequest`: `{ "email": string, "password": string, "nombreCompleto": string?, "role": "Admin"|"Usuario" }`

## Errores

- Validación fallida → `400` (FluentValidation, vía middleware).
- Credenciales inválidas / token expirado → `401`.
- Sin permisos → `403` (autorización de ASP.NET Core).
- Email duplicado (Identity) → `400` con el detalle del error.
