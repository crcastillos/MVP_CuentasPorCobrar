# MVP_CuentasPorCobrar

MVP de cuentas por cobrar sobre la base de **Tributo SV DTE**: registro de documentos tributarios electrónicos (DTE) desde JSON, consulta de documentos registrados y, en la etapa actual, gestión de sus **condiciones de pago**.

## Etapa actual: condiciones de pago

- Selección obligatoria de **Contado** o **Crédito** antes de almacenar un DTE.
- Configuración del vencimiento al crédito por **días de crédito** o por **fecha**.
- Cálculo desde la **fecha de emisión del JSON**, no desde la fecha del sistema.
- Advertencia y alternativas para vencimientos en **domingo**.
- Modificación del vencimiento de documentos al crédito, sin cambiar la condición ni la emisión.
- Asignación inicial de condición a documentos históricos, sin backfill ni alteración del JSON original.
- Consulta con condición, emisión, días y vencimiento; filtros server-side por condición y rango de vencimiento, con paginación.
- En **Leer DTE**, la verificación de existencias oculta la acción de guardar cuando el documento ya está almacenado en el servidor.
- Representación gráfica del DTE con dos variantes: **Estándar** (fiscal) e **Institucional** (con logo INNOVASAL). La vista previa abre la institucional por defecto y ambas se pueden descargar.
- Persistencia transaccional documento + condición.

No se implementan todavía pagos, abonos, saldos, mora, conciliaciones ni reportes.

## Seguridad de sesión

- Sesión con **30 minutos de inactividad** y aviso **SweetAlert2** a los 3 minutos restantes, con cuenta regresiva y opciones para continuar o cerrar sesión.
- Renovación automática del access token (proactiva y con reintento único ante `401`).
- Refresh token con rotación, detección de reutilización y revocación por cambio/restablecimiento de contraseña y por cambio de rol.
- Endpoint `GET /api/auth/session`, limpieza periódica de tokens vencidos y sincronización entre pestañas.

Más detalle en la [especificación de manejo de sesiones](Documentacion/Sesiones/ManejoDeSesiones.md).

### Pruebas de sesión

- `npm run session:check` verifica los cálculos de tiempo.
- `npm run session:browser` usa Edge y una SPA de desarrollo conectada a la API de prueba. Configura `SESSION_TEST_EMAIL`, `SESSION_TEST_PASSWORD` y, si cambias el puerto de Vite, `SESSION_BASE_URL`. Para usar otro navegador basado en Chromium, indica su ejecutable en `SESSION_BROWSER_PATH`. Usa `TRIBUTO_API_PROXY_TARGET` al iniciar Vite si la API escucha en un puerto distinto de 5000.
- Para los escenarios rápidos, inicia Vite con `VITE_IDLE_TIMEOUT_MS=12000` y `VITE_WARNING_BEFORE_MS=5000`. Ejecuta la prueba con `SESSION_IDLE_MS=12000` y `SESSION_WARNING_MS=5000`. Para medir 27 y 30 minutos reales, inicia Vite con los valores por defecto y ejecuta la prueba con `SESSION_WALL_CLOCK=1`. Con esos mismos valores por defecto, `SESSION_CHECK_RENEWAL=1` adelanta el reloj del navegador para verificar la renovación silenciosa.
- `npm run session:api` usa `SESSION_API_BASE_URL` y las credenciales de un administrador en una API local con una base de prueba migrada. Crea un usuario de prueba. Con `SESSION_DATABASE_URL` y `SESSION_PSQL_PATH` si `psql` no está en el PATH, prepara códigos de un solo uso en esa base para verificar el cambio y restablecimiento de contraseña.

Ejecuta las suites de navegador y API por separado para respetar el límite de solicitudes de inicio de sesión.

## Tecnologías

| Capa | Tecnología |
|---|---|
| Frontend | React 19, TypeScript, Vite 8, Tailwind CSS 4 |
| Backend | ASP.NET Core 10, Clean Architecture, FluentValidation |
| Persistencia | EF Core 10 + Npgsql, PostgreSQL |
| Autenticación | Identity + JWT |
| PDF | `@react-pdf/renderer` + `pdfjs-dist` (cliente) |

## Estructura

```text
src/
  app/                       Arranque y composición de la SPA
  domain/                    Modelos DTE, validación y reglas de vencimiento
  application/               Contratos y políticas de documentos y sesión
  infrastructure/            HTTP, catálogos, archivos del navegador y PDF
  presentation/              Pantallas, componentes, hooks de React y estilos
  shared/                    Formatos compartidos entre la interfaz y el PDF
Backend/
  TributoSV.Domain/           Entidades y reglas de negocio
  TributoSV.Application/      Casos de uso, contratos y validadores
  TributoSV.Infrastructure/   PostgreSQL, EF Core, Identity y migraciones
  TributoSV.Api/              Controladores, middleware y composición
  TributoSV.Tests/            Pruebas unitarias xUnit
  scripts/                   Herramientas de catálogos
  seed/                      Datos iniciales de catálogos
public/                      Recursos estáticos servidos por Vite
scripts/                     Generación de muestras y verificaciones
Documentacion/                Guías, diseño, historial y archivos auxiliares
```

La SPA mantiene el dominio independiente de React, HTTP y PDF. Aplicación usa el dominio. Los adaptadores de infraestructura y las pantallas consumen ambas capas. El punto de entrada de Vite está en `src/app/main.tsx`.

En el backend, la API conecta aplicación e infraestructura. Los casos de uso acceden a persistencia a través de `IAppDbContext` y usan operadores de consulta de EF Core. La implementación y las migraciones están en infraestructura.

## Puesta en marcha

- Backend: ver [guía del backend](Documentacion/Backend.md).
- Frontend: `npm install` y `npm run dev` (Vite); el proxy de desarrollo reenvía `/api` a `http://localhost:5000`.
- Verificación de lógica de condiciones: `npm run payments:check`.

## Menú principal

Tras iniciar sesión, la SPA muestra un **menú principal** con una tarjeta por módulo: **Cuentas por cobrar**, **Configuraciones** y **Compras** (aún sin componentes). Cada módulo permite volver al menú principal. Más detalle en [Menú principal](Documentacion/UI/Menu-Principal.md).

## Cuentas por cobrar

En **DTE Registrados**, abre una venta para consultar su saldo, registrar o anular cobros y gestionar retenciones. Al registrar un cobro por **transferencia o depósito bancario** se exige la **cuenta de origen**; para las demás formas de pago es opcional. Desde un CCF o su nota de crédito puedes aplicar o retirar el ajuste. En **Configuraciones**, un administrador habilita formas de pago y mantiene el catálogo de instituciones bancarias. [Plan aprobado y criterios de aceptación](Documentacion/PLAN_Implementacion_Pagos_Abonos_y_Retenciones.md)

Para el despliegue, usa una copia de PostgreSQL y confirma la cadena de conexión de destino antes de aplicar las migraciones `AgregarCuentasPorCobrar` y `AgregarCuentaOrigenCobro`. Aplica primero el esquema y después publica la API y la SPA. Verifica el saldo de un DTE histórico y los doce códigos CAT-017. Si debes revertir la aplicación después de registrar movimientos, conserva las tablas financieras y el historial.

La aceptación local en Windows construye primero la API y luego usa un PostgreSQL aislado con datos sintéticos. El parámetro `-SoloApi` omite la prueba de navegador. Puedes indicar otras ubicaciones de PostgreSQL o Chromium con `-PostgreSqlBin` y `-Chromium`.

```powershell
dotnet build Backend/TributoSV.Api
./scripts/check-cobros-local.ps1
```

## Documentación de la etapa

- [Análisis y diseño](Documentacion/Condiciones-Pago/01-ANALISIS-Y-DISENO.md)
- [API y migración](Documentacion/Condiciones-Pago/02-API-Y-MIGRACION.md)
- [Pruebas y aceptación](Documentacion/Condiciones-Pago/03-PRUEBAS-Y-ACEPTACION.md)
- [Seguridad y sesión](Documentacion/Condiciones-Pago/04-SEGURIDAD-Y-SESION.md)

- [Despliegue en Netlify](Documentacion/Despliegue/NETLIFY_DEPLOY.md)
- [Diseño anterior](Documentacion/Stage-2/10-ARQUITECTURA-GENERAL.md)

`Documentacion/Fases`, `Documentacion/Stage-2` y `Documentacion/Razonamiento` conservan el contexto y las referencias de sus respectivas etapas. `Documentacion/Archivo` reúne los respaldos de permisos y los recursos de la plantilla.
