# 05 — Seguridad y protección de datos

> Prioridad alta. Los DTE contienen datos personales y tributarios del emisor y del receptor (NIT/NRC/DUI, nombres, direcciones, actividad económica, valores económicos). Este documento define las medidas para todo el ciclo de vida.

## 1. Modelo de amenazas resumido

| Riesgo | Impacto | Mitigación principal |
|---|---|---|
| Interceptación en tránsito (MITM) | Fuga de datos tributarios | HTTPS/TLS en todo el flujo |
| Acceso no autenticado a la API | Lectura/escritura no autorizada | Autenticación JWT + autorización |
| Usuario accede a documentos ajenos | Fuga entre cuentas | Propiedad de documentos + filtro por `usuario_id` |
| Inyección SQL | Corrupción/robo de datos | Consultas parametrizadas (EF Core) y validación |
| Exposición de credenciales | Compromiso de BD | Secretos fuera del código; conexión solo en backend |
| Fuga en logs | PII en bitácoras | No loguear PII; redacción |
| Pérdida de datos | Indisponibilidad | Respaldos cifrados y retención |
| Almacenamiento prolongado no autorizado | Incumplimiento normativo | Política de retención/eliminación |

## 2. Comunicación entre componentes

```
Frontend (SPA)  ──HTTPS──▶  API ASP.NET Core  ──TLS o red privada──▶  Base de datos
```

- **HTTPS/TLS obligatorio** entre SPA y API (HSTS).
- **Conexión a la base de datos solo en el backend:** la cadena de conexión vive en configuración segura (variables de entorno / gestor de secretos), nunca en el frontend ni en el código fuente.
- **CORS restringido** a orígenes explícitos (la URL de la SPA); no `AllowAnyOrigin`.
- **Validación de solicitudes:** tamaño (≤ 6 MB), tipo de contenido, esquema JSON y estructura DTE.
- **Inyección SQL:** eliminada por uso de EF Core/LINQ con parámetros; prohibido SQL concatenado.
- **Gestión segura de errores:** `ProblemDetails` sin detalles internos ni stack traces; excepción global centralizada.
- **Protección de endpoints:** autenticación en rutas de documentos/catálogos; limitación de tasa (rate limiting) en login e ingesta.

## 3. Protección de información sensible

### Necesarias (MVP)

1. **Cifrado en tránsito:** TLS 1.2+ en SPA→API y API→BD (o red privada/VPC).
2. **Cifrado en reposo:** cifrado a nivel de disco/volumen de la base de datos (o TDE del motor). Responsabilidad del administrador de la BD.
3. **Control de acceso por registros:** cada documento tiene `usuario_id`; las consultas filtran siempre por el usuario autenticado.
4. **Gestión de secretos:** cadenas de conexión, claves JWT y claves de cifrado en `User Secrets` (dev) / gestor de secretos (prod); nunca en el repo.
5. **Prevención de fuga en logs:** no registrar NIT/DUI/NRC, `numeroControl` ni `codigoGeneracion` completos; enmascarar identificadores.
6. **Respaldos cifrados y recuperables.**

### Opcionales / diferidas

7. **Cifrado a nivel de aplicación** (AES-GCM) de campos especialmente sensibles (p. ej., `num_documento`/DUI). **No recomendado por defecto:** rompe consultas por esos campos y complica índices. Solo si un requisito normativo lo exige, y acompañado de un índice hash (HMAC) para búsqueda determinística.
8. **Retención y eliminación:** política de borrado bajo demanda (GDPR/LOPDP) con borrado en cascada; se diseña ahora, se implementa con el backend.

**Principio:** no cifrar indiscriminadamente. Se cifra en tránsito y en reposo (infraestructura) y se controla el acceso por usuario; el cifrado a nivel de campo es la excepción justificada.

## 4. Autenticación y autorización

La Etapa 1 no autentica. Para la Etapa 2 se propone:

- **Registro e inicio de sesión de usuarios** (el alcance exacto se define en la implementación; puede ser auto-registro o alta por administrador).
- **JWT** (access token de corta duración + refresh token), o una alternativa documentada si se prefiere un IdP externo.
- **Roles:** `Administrador` (gestiona catálogos y usuarios) y `Usuario` (gestiona sus documentos). Extensible a más roles.
- **Propiedad de documentos:** `documentos.usuario_id`; un usuario solo consulta/listas/borra sus documentos. El administrador puede ver todos si la política lo autoriza.
- **Autorización por políticas** (policy-based) en el API, no solo por rol.
- **Contraseñas:** hash con función adecuada (p. ej., PBKDF2/BCrypt/Argon2 vía ASP.NET Core Identity), nunca en texto plano.

**Justificación:** la separación por usuario es necesaria porque no todos los usuarios deben consultar todos los documentos; JWT + roles cubre el MVP sin infraestructura adicional, y la propiedad en la fila es la garantía más simple y robusta de aislamiento.

## 5. Consideraciones de integridad del documento

- `hash_sha256` del JSON original para detectar duplicados y verificar integridad.
- `firmaElectronica` y `selloRecibido` se conservan en `json_original`. La **verificación criptográfica de la firma** queda **pendiente** (requiere el algoritmo/llaves del MH, no verificados); no se implementa en el MVP sin confirmación.

## 6. Decisiones pendientes

1. Alcance del auto-registro (abierto vs. por invitación/admin).
2. Requisito legal de cifrado a nivel de campo (según normativa aplicable).
3. Política de retención/eliminación y plazos.
4. Verificación de firma electrónica (algoritmo/llaves del MH).
