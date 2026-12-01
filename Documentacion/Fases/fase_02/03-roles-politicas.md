# Fase 02 · 03 — Roles, políticas y aislamiento

## Roles

| Rol | Permisos |
|---|---|
| `Admin` | Crear usuarios, cambiar roles, importar catálogos (Fase 04). |
| `Usuario` | Gestionar sus propios documentos (Fase 03). |

## Autorización

- `[Authorize]` a nivel de controlador: exige token.
- `[AllowAnonymous]` solo en `login` y `refresh`.
- `[Authorize(Roles = "Admin")]` en alta de usuarios, listado y cambio de rol.

## Aislamiento entre usuarios (preparación Fase 03)

- `documentos.usuario_id` guarda el `sub` del JWT.
- Toda consulta de documentos filtrará por `usuario_id == CurrentUserService.UserId` (salvo rol Admin si se define).
- El dominio no referencia Identity; solo conserva el Id (Guid) del propietario.

## Siembra de roles y administrador inicial

`IdentitySeeder.SeedAsync` (llamado al arrancar):

1. Crea los roles `Admin` y `Usuario` si no existen.
2. Si `Admin:Email` y `Admin:Password` están configurados, crea el usuario administrador y le asigna el rol `Admin`.

## Decisiones pendientes

- Si el rol `Admin` podrá ver documentos de todos los usuarios (por defecto: no; solo administra usuarios y catálogos). Confirmar en Fase 03.
