# Seguridad y ciberresiliencia de sesión

> Implementa las correcciones y recomendaciones de la auditoría de sesión y el control de inactividad de 30 minutos con aviso SweetAlert2.

## 1. Comportamiento de la sesión

| Aspecto | Valor / comportamiento |
|---|---|
| Access token JWT | 30 minutos (renovación automática) |
| Refresh token | 7 días, rotación por uso, cookie HttpOnly |
| Inactividad | 30 minutos sin actividad → cierre |
| Aviso previo | 3 minutos antes, con cuenta regresiva `mm:ss` |
| Opciones del aviso | **Continuar sesión** (refresca y reinicia) o **Cerrar sesión** |
| Al agotarse | Se cierra sesión, se muestra aviso informativo y se redirige al login |
| Actividad del usuario | Reinicia el contador de inactividad |

## 2. Cambios de backend

- **Familia de refresh tokens:** [`RefreshToken.cs`](../../Backend/TributoSV.Infrastructure/Identity/RefreshToken.cs) agrega `TokenFamilyId` y `ReplacedByTokenHash`.
- **Rotación y reutilización:** [`IdentityService.cs`](../../Backend/TributoSV.Infrastructure/Identity/IdentityService.cs) revoca el token anterior, enlaza el nuevo y, si se reutiliza un token revocado, revoca toda la familia.
- **Revocación por seguridad:** cambiar/restablecer contraseña y cambiar rol revocan todos los refresh tokens del usuario.
- **Endpoint de estado:** `GET /api/auth/session` ([`AuthController.cs`](../../Backend/TributoSV.Api/Controllers/AuthController.cs)) devuelve expiración del access y del refresh.
- **Limpieza:** [`RefreshTokenCleanupService.cs`](../../Backend/TributoSV.Infrastructure/Identity/RefreshTokenCleanupService.cs) purga tokens vencidos/revocados.
- **CORS:** `AllowCredentials` en [`Program.cs`](../../Backend/TributoSV.Api/Program.cs).
- **Token providers:** `AddDefaultTokenProviders()` para habilitar el cambio/restablecimiento de contraseña.
- **Migración:** `20261128213624_ReforzarSesiones` (familia, índice único `token_hash`, backfill).

## 3. Cambios de frontend

- [`session.ts`](../../src/application/session/session.ts): tiempos, cuenta regresiva y umbrales (testeable).
- [`client.ts`](../../src/infrastructure/http/client.ts): renovación single-flight y reintento único ante `401`.
- [`auth.ts`](../../src/infrastructure/http/auth.ts): guarda `expiresAt`, `getSession`, logout que limpia el token en `finally`.
- [`AuthContext.tsx`](../../src/presentation/auth/AuthContext.tsx): estado de sesión, `renewSession`, `sessionExpired`, avisos y sincronización entre pestañas.
- [`useSessionManager.ts`](../../src/presentation/auth/useSessionManager.ts): inactividad, actividad, aviso y renovación proactiva.
- [`SessionExpiryDialog.ts`](../../src/presentation/auth/SessionExpiryDialog.ts): aviso SweetAlert2 con cuenta regresiva.
- [`ProfileModal.tsx`](../../src/presentation/auth/ProfileModal.tsx): muestra la política y la próxima renovación del acceso.
- [`LoginScreen.tsx`](../../src/presentation/auth/LoginScreen.tsx): aviso cuando la sesión expiró por inactividad.
- Dependencia nueva: `sweetalert2` (solicitada explícitamente).

## 4. UX Writing

- **Aviso:** “Tu sesión está por expirar” / “Por tu seguridad, cerraremos tu sesión en **mm:ss**. Selecciona **Continuar sesión** para seguir trabajando o **Cerrar sesión** para salir.”
- **Cierre:** “Sesión cerrada por inactividad” / “Tu sesión se cerró por inactividad. Vuelve a iniciar sesión para continuar.”
- **Perfil:** “Tu sesión se renueva automáticamente con tu actividad y se cerrará tras 30 minutos de inactividad.”

## 5. Pruebas

- Backend: compilación correcta; **20/20** pruebas unitarias.
- Frontend: `tsc`, build de Vite y lint **0 errores** (11 advertencias preexistentes).
- Lógica de sesión: **6/6** verificaciones (`scripts/check-session.ts`).
- Integración API (PostgreSQL desechable): **17/17** verificaciones — estado de sesión, rotación, reutilización con revocación de familia, revocación por cambio de contraseña y por cambio de rol.
- Migración aplicada y verificada (`token_family_id NOT NULL`, índice único en `token_hash`).

## 6. Configuración de tiempos

Los tiempos se pueden ajustar con variables de entorno Vite (útiles para pruebas):

| Variable | Valor por defecto |
|---|---|
| `VITE_IDLE_TIMEOUT_MS` | `1800000` (30 min) |
| `VITE_WARNING_BEFORE_MS` | `180000` (3 min) |
| `VITE_ACCESS_REFRESH_LEAD_MS` | `180000` (3 min) |

## 7. Limitaciones

- La inactividad se controla en el cliente; cerrar la pestaña detiene el temporizador. El refresh token sigue gobernado por sus 7 días.
- `BroadcastChannel` requiere navegadores modernos; sin soporte, la sincronización queda limitada a la pestaña activa.
- La renovación automática asume que el navegador y la API comparten reloj aproximado; se refresca 3 minutos antes para absorber diferencias.
