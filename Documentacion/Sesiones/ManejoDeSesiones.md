# Manejo de sesión — Especificación técnica

> Documento de referencia del módulo de sesión de **Tributo SV DTE**.
> Describe cómo se autentica, se mantiene, se renueva y se cierra la sesión, y el comportamiento esperado ante inactividad y eventos de seguridad.

## 1. Objetivo

Definir el ciclo de vida de la sesión para que:

- El acceso a los recursos esté protegido por un token de vida corta.
- La sesión pueda mantenerse sin volver a pedir credenciales durante un periodo razonable.
- Se detecte la reutilización de tokens y se revoquen las sesiones comprometidas.
- Se cierre la sesión tras un periodo de **inactividad** configurable.
- El usuario reciba un aviso claro antes del cierre y pueda continuar o salir.

## 2. Modelo de tokens

| Elemento | Tipo | Vida | Dónde vive |
|---|---|---|---|
| Access token | JWT (HS256) | 30 minutos | Memoria del navegador (`Authorization: Bearer`) |
| Refresh token | Opaco, 64 bytes, guardado como SHA-256 | 7 días | Cookie `HttpOnly` + fila en `refresh_tokens` |

### 2.1 Access token

- Claims: `sub` (id de usuario), `email`, `jti`, nombre y `role`.
- Validación en el backend: firma, emisor, audiencia y vigencia.
- No se guarda en `localStorage`/`sessionStorage`; se conserva solo en memoria.

### 2.2 Refresh token

- El cliente nunca lo lee: viaja en cookie `HttpOnly`, `SameSite=Strict`, `Secure` fuera de desarrollo, `Path=/api/auth`.
- En base de datos se guarda únicamente su hash SHA-256, junto con:
  - `TokenFamilyId`: identifica la cadena de rotación.
  - `ReplacedByTokenHash`: token que lo sustituyó al rotar.
  - `ExpiresAt`, `CreatedAt`, `RevokedAt`.

## 3. Ciclo de vida

### 3.1 Inicio de sesión

1. El usuario envía credenciales (`POST /api/auth/login`) o código OTP (`POST /api/auth/login-otp`).
2. El backend valida y emite:
   - Un access token JWT de 30 minutos.
   - Un refresh token de 7 días (se guarda su hash) y una cookie `HttpOnly`.
3. El frontend guarda el access token y su `expiresAt` en memoria.

### 3.2 Restauración al cargar la aplicación

Al montar la SPA:

1. `POST /api/auth/refresh` (con la cookie).
2. `GET /api/users/me` para confirmar la identidad.
3. `GET /api/auth/session` para obtener las expiraciones actuales.

Si cualquiera falla, se muestra la pantalla de login.

### 3.3 Renovación proactiva

- Cuando al access token le quedan **3 minutos o menos**, el frontend ejecuta un refresh **en silencio**.
- Así, un usuario activo no experimenta un `401` aunque su access token haya vencido.

### 3.4 Reintento ante `401`

- Si una petición protegida recibe `401`, el cliente intenta **una sola vez** un refresh compartido (single-flight) y repite la petición.
- Si el refresh falla, se limpia el token y se emite el evento de sesión expirada.

### 3.5 Rotación y reutilización

- Cada refresh **revoca el token anterior** y emite uno nuevo dentro de la misma familia, enlazando ambos con `ReplacedByTokenHash`.
- Si se presenta un refresh token ya revocado (posible robo/reutilización), se **revoca toda la familia** y se responde `401`.

### 3.6 Cierre de sesión

`POST /api/auth/logout`:

1. Revoca el refresh token del usuario.
2. Borra la cookie.
3. El frontend limpia el access token en memoria **incluso si la petición falla** (en un `finally`).

### 3.7 Revocación por eventos de seguridad

Se revocan **todos** los refresh tokens activos del usuario cuando:

- Cambia su contraseña.
- Restablece su contraseña.
- Un administrador cambia su rol (los roles van dentro del JWT).

### 3.8 Limpieza periódica

Un servicio en segundo plano (`RefreshTokenCleanupService`) elimina:

- Refresh tokens vencidos hace más de 1 día.
- Refresh tokens revocados hace más de 7 días.

## 4. Control de inactividad (30 minutos)

### 4.1 Reglas

| Parámetro | Valor por defecto | Variable de entorno |
|---|---|---|
| Tiempo máximo de inactividad | 30 min | `VITE_IDLE_TIMEOUT_MS` |
| Antelación del aviso | 3 min | `VITE_WARNING_BEFORE_MS` |
| Antelación de renovación del access token | 3 min | `VITE_ACCESS_REFRESH_LEAD_MS` |

### 4.2 Qué se considera actividad

Reinicia el contador cualquiera de estos eventos:

- `pointerdown` (clic/tap del ratón o táctil)
- `keydown` (teclado)
- `scroll`
- `touchstart`

### 4.3 Comportamiento esperado

1. **0–27 min sin actividad:** nada visible; la sesión permanece activa.
2. **A los 27 min (quedan 3 min):** se muestra un aviso **SweetAlert2**:
   - Título: *“Tu sesión está por expirar”*.
   - Cuerpo con cuenta regresiva **`mm:ss`** en vivo.
   - Botones:
     - **Continuar sesión**: refresca el token y reinicia el contador.
     - **Cerrar sesión**: cierra la sesión y muestra el login.
3. **A los 30 min:** el gestor cierra la sesión (independientemente de si el aviso está abierto), muestra *“Sesión cerrada por inactividad”* y redirige al login.
4. **Cualquier actividad** mientras el aviso está abierto equivale a continuar: cierra el aviso y reinicia el contador.

### 4.4 Nota sobre pestañas en segundo plano

Los navegadores pueden ralentizar temporizadores en pestañas en segundo plano (hasta ~1 minuto). El cierre se produce igualmente, pero puede retrasarse levemente. Para validar el flujo, se recomienda hacerlo con la pestaña visible.

## 5. Estado de sesión

- `GET /api/auth/session` (requiere `Bearer`) devuelve:
  - `accessTokenExpiresAt`
  - `refreshTokenExpiresAt`
  - `accessTokenRemainingSeconds`
  - `refreshTokenRemainingSeconds`
  - `serverTimeUtc`
- El perfil muestra la política de inactividad y el tiempo hasta la próxima renovación del access token.

## 6. Sincronización entre pestañas

Se usa `BroadcastChannel('tributo-session')`:

- Al cerrar sesión o expirar en una pestaña, se notifica a las demás para que también limpien su estado.
- Si el navegador no lo soporta, el comportamiento queda limitado a la pestaña activa.

## 7. Componentes y archivos

### Backend

- `Identity/IdentityService.cs`: emisión, rotación, reutilización y revocación.
- `Identity/RefreshToken.cs`: entidad del refresh token (familia y enlace).
- `Identity/RefreshTokenCleanupService.cs`: purga de tokens obsoletos.
- `Controllers/AuthController.cs`: login, refresh, logout y `GET /api/auth/session`.
- `Application/Auth/AuthDtos.cs`: `SessionInfoDto`.
- `Persistence/Configurations/RefreshTokenConfiguration.cs`: índice único y familia.
- Migración `ReforzarSesiones`.

### Frontend

- `lib/session.ts`: tiempos, cuenta regresiva y umbrales.
- `api/client.ts`: cliente HTTP con single-flight y reintento ante `401`.
- `api/auth.ts`: login, refresh, logout y estado de sesión.
- `auth/AuthContext.tsx`: estado global de la sesión.
- `auth/useSessionManager.ts`: temporizador de inactividad y renovación.
- `auth/sessionChannel.ts`: sincronización entre pestañas.
- `components/session/SessionExpiryDialog.ts`: aviso SweetAlert2.
- `components/ProfileModal.tsx`: visibilidad del estado de sesión.

## 8. Seguridad

- Access token de vida corta y solo en memoria.
- Refresh token opaco, hasheado en base de datos y en cookie `HttpOnly`.
- Rotación por uso y revocación de familia ante reutilización.
- Revocación total al cambiar/restablecer contraseña y al cambiar rol.
- CORS con `AllowCredentials` y validación de origen.
- Rate limiting en login (`10/min`), OTP (`5/5 min`) y captcha (`20/5 min`).
- No se registran tokens ni datos sensibles en logs.

## 9. Limitaciones conocidas

- La inactividad se controla en el cliente; cerrar la pestaña detiene el temporizador.
- El refresh token sigue gobernado por sus 7 días; no hay un máximo absoluto de sesión implementado.
- El access token ya emitido es válido hasta su expiración aunque se haga logout (JWT stateless).

## 10. Pruebas de aceptación

| # | Escenario | Resultado esperado |
|---|---|---|
| 1 | 30 min sin actividad | Cierra sesión y muestra el login |
| 2 | Quedan 3 min de inactividad | SweetAlert2 con cuenta regresiva y 2 botones |
| 3 | “Continuar sesión” | Refresca el token y reinicia el contador |
| 4 | Actividad del usuario | Reinicia el contador |
| 5 | “Cerrar sesión” | Cierra sesión y redirige al login |
| 6 | `401` en una petición | Refresh single-flight + reintento; si falla, cierra sesión |
| 7 | Access token próximo a vencer | Se renueva en silencio 3 min antes |
| 8 | Logout con fallo de red | Limpia el token en memoria |
| 9 | Cambiar/restablecer contraseña | Revoca los refresh tokens |
| 10 | Reutilizar refresh token | Revoca la familia y responde `401` |
| 11 | Cambiar rol | Revoca los refresh tokens del usuario |
| 12 | Estado de sesión | Endpoint y perfil muestran el tiempo restante |
