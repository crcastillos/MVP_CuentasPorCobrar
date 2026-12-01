# Guía de despliegue — Tributo SV DTE en Netlify

> **Importante:** Netlify solo sirve **frontend estático** (el build de Vite). El **backend ASP.NET Core (.NET 10)** y la **base de datos PostgreSQL** deben alojarse en otro servidor. Esta guía cubre ambos.

## Arquitectura objetivo

```
Navegador ──▶ Netlify (React/Vite, dist/)
                │  /api/*  (proxy o cross-origin)
                ▼
        Backend ASP.NET Core (otro host) ──▶ PostgreSQL (site4now.net u otro)
```

---

## Paso 1 — Publicar el backend (requisito previo)

1. **Elige un host que ejecute .NET 10**:
   - VPS (Linux/Windows), Azure App Service, Railway, Fly.io, Render, etc.
   - Debe ser accesible por **HTTPS** (obligatorio para la cookie `Secure`).

2. **Publica** la API:
   ```powershell
   cd Backend
   dotnet publish TributoSV.Api/TributoSV.Api.csproj -c Release -o ./publish
   ```
   Sube la carpeta `publish` al host y arráncala (p. ej. `dotnet TributoSV.Api.dll`).

3. **Configura variables de entorno** en el host:
   | Variable | Valor |
   |---|---|
   | `ConnectionStrings__DefaultConnection` | Cadena de PostgreSQL (ej. `Host=pg8001.site4now.net;Port=6432;Database=db_aa20c2_finanzas;Username=aa20c2_finanzas;Password=...`) |
   | `Jwt__Secret` | Secreto JWT (>=32 caracteres) |
   | `Jwt__Issuer` / `Jwt__Audience` | `TributoSV` (o tu dominio) |
   | `Admin__Email` / `Admin__Password` | Cuenta administradora inicial |
   | `Cors__Origins` | El dominio de Netlify, ej. `https://tu-app.netlify.app` |
   | `Security__EncryptionKey` | (opcional) clave base64 de 32 bytes para cifrar la contraseña SMTP |

4. **Aplica la migración** de base de datos una vez en el host:
   ```powershell
   dotnet ef database update --project TributoSV.Infrastructure --startup-project TributoSV.Api
   ```
   (o ejecuta `dotnet run` con la conexión correcta; la migración `SeguridadLogin` debe aplicarse).

5. Verifica con: `https://tu-backend.com/health` → `{ "status": "ok" }`.

---

## Paso 2 — Preparar el frontend

```powershell
pnpm install
pnpm build          # genera la carpeta dist/
```

El build queda en `dist/`. No incluye el proxy de desarrollo (ese es solo para `pnpm dev`).

---

## Paso 3 — Conexión frontend ↔ backend

### Opción A — Proxy same-origin (RECOMENDADA)

Con un proxy, el navegador ve frontend y backend en el **mismo origen**, y la cookie HttpOnly (`SameSite=Strict`) sigue funcionando **sin cambios**.

Crea `netlify.toml` en la raíz del repo:

```toml
[build]
  command = "pnpm build"
  publish = "dist"

[[redirects]]
  from = "/api/*"
  to = "https://tu-backend.com/api/:splat"
  status = 200
  force = true
```

- Deja `VITE_API_URL` **vacío** (usa rutas relativas `/api`).
- Netlify reenvía `/api/*` al backend por el mismo dominio.

### Opción B — Cross-origin directo

Si no usas proxy:

1. En Netlify define la variable `VITE_API_URL = https://tu-backend.com`.
2. En el backend, cambia la cookie a `SameSite=None` y habilita credenciales CORS:

   `Backend/TributoSV.Api/Controllers/AuthController.cs`:
   ```csharp
   SameSite = SameSiteMode.None,   // antes Strict
   ```

   `Backend/TributoSV.Api/Program.cs`:
   ```csharp
   options.AddDefaultPolicy(policy => policy
       .WithOrigins(origins)
       .AllowAnyHeader()
       .AllowAnyMethod()
       .AllowCredentials());
   ```

   > `SameSite=None` exige `Secure=true` (ya lo está en producción).

---

## Paso 4 — Subir a Netlify

### A) Conectando el repositorio (GitHub/GitLab)

1. En Netlify: **Add new site → Import an existing project**.
2. Conecta el repositorio.
3. Configura:
   - **Build command:** `pnpm build`
   - **Publish directory:** `dist`
   - **Node version:** 20+ (en *Build settings → Variables*).
4. Agrega las variables de entorno (`VITE_API_URL` si usas Opción B).
5. **Deploy site**.

Cada `git push` a la rama principal reconstruye y publica.

### B) Arrastrar la carpeta `dist/`

1. Ejecuta `pnpm build` en local.
2. En Netlify: **Deploys → Drag and drop your site output folder**.
3. Suelta la carpeta `dist/`.

> Nota: con este método no hay build automático ni proxy desde `netlify.toml` (el archivo debe subirse con el repo en el método A).

---

## Paso 5 — Verificación

1. Abre `https://tu-app.netlify.app`.
2. Inicia sesión con **correo + contraseña** (y prueba **Código OTP**).
3. Recarga la página (F5): la sesión debe persistir (cookie HttpOnly).
4. Carga un DTE, guárdalo y revisa **DTE Registrados**.
5. Configura **SMTP** (perfil → SMTP → Probar envío).

---

## Checklist de seguridad (producción)

- [ ] Backend sirve por **HTTPS**.
- [ ] `Cors__Origins` apunta solo a tu dominio Netlify.
- [ ] `Jwt__Secret` largo y fuera del código.
- [ ] `Security__EncryptionKey` configurada (o derivada del secreto JWT).
- [ ] La cookie de refresh es `HttpOnly` + `Secure` (+ `SameSite=Strict` con proxy, o `None` sin proxy).
- [ ] `Admin__Password` inicial cambiada.
- [ ] Migraciones aplicadas en la BD de producción.

---

## Notas

- **Netlify no ejecuta .NET ni PostgreSQL.** El backend vive en otro host.
- La cookie `tributo_refresh` es **HttpOnly**; si usas cross-origin, usa la **Opción B** y recuerda `SameSite=None`.
- Para desarrollo local no cambies nada: `pnpm dev` ya usa el proxy de Vite hacia `http://localhost:5000`.
