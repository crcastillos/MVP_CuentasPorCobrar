# Condiciones de pago — Pruebas y aceptación

## 1. Entorno de verificación

- **Backend:** .NET SDK 10.0.401; solución `Backend/TributoSV.slnx`; pruebas xUnit en `Backend/TributoSV.Tests`.
- **Base de datos:** PostgreSQL 17 local, clúster **desechable** en un directorio temporal, puerto alterno y autenticación de prueba. Se aplicaron todas las migraciones sobre una base vacía.
- **Frontend:** Node 24, TypeScript, Vite 8, oxlint.
- **API:** ejecutada en `http://127.0.0.1:5055` contra la base desechable, con un administrador de prueba. El clúster y la API se detuvieron y eliminaron al terminar.

## 2. Comandos ejecutados

```powershell
# Backend
dotnet build Backend/TributoSV.slnx --nologo -v:minimal
dotnet test Backend/TributoSV.Tests/TributoSV.Tests.csproj --nologo

# Migración sobre base desechable
dotnet ef database update --project Backend/TributoSV.Infrastructure --startup-project Backend/TributoSV.Api

# Frontend
node node_modules/typescript/bin/tsc -b
node node_modules/vite/bin/vite.js build
node node_modules/oxlint/bin/oxlint
node node_modules/tsx/dist/cli.mjs --tsconfig tsconfig.scripts.json scripts/check-payment-terms.ts
```

> El sandbox bloquea canales internos y escrituras de MSBuild/npm; los comandos se ejecutaron con aprobación de acceso completo temporal. No se modificó configuración del proyecto por esta razón.

## 3. Resultados

| Verificación | Resultado |
|---|---|
| Compilación backend | **0 errores** (12 advertencias NU1902/NU1903 preexistentes de MailKit/MimeKit/Pkcs) |
| Pruebas unitarias backend | **20/20 correctas** |
| Compilación frontend (`tsc -b` + Vite) | **Correcta** |
| Lint frontend | **0 errores**; 11 advertencias preexistentes, ninguna introducida por los componentes nuevos de pago |
| Verificaciones de lógica de fechas frontend | **9/9 correctas** |
| Migración aplicada | **Correcta** en PostgreSQL 17 |
| Esquema verificado | Columnas, `CHECK`, unique index, FK cascade e índices correctos |
| Pruebas de integración API | **42/42 aserciones correctas** |
| Verificación adicional PUT domingo / PUT inválido | **Correcta** (`200` y `400`) |
| Conteo posterior de prueba | 14 documentos, 14 condiciones, 0 filas en `documento_pagos` (fixtures sin pagos declarados) |

### 3.1 Pruebas unitarias backend

- Cálculo de vencimiento por días.
- Cálculo de días entre fechas.
- Cambio de año y año bisiesto.
- Rechazo de 0, negativos y valores superiores a 36 500.
- Vencimiento posterior a emisión; fechas históricas permitidas.
- Detección de domingo, viernes anterior y lunes siguiente.
- Validadores: condición obligatoria, modalidad obligatoria, días válidos, contado sin fechas, fecha requerida en modificación y documento JSON objeto.

### 3.2 Verificaciones frontend

- Suma/resta de días sin depender de la zona horaria local.
- Cálculo de días y validación de calendario (por ejemplo, `2026-02-30` inválido; `2028-02-29` válido).
- Días enteros positivos, rechazo de vacío, cero, negativos, decimales, letras y exceso.
- Rechazo de vencimiento igual o anterior a la emisión.
- Alternativas de domingo dinámicas y viernes inválido cuando no es posterior a la emisión.
- Días efectivos al elegir viernes/lunes.
- Resumen de condición para las tarjetas.

### 3.3 Integración API

Se crearon DTEs sintéticos válidos (DTE-01 v2) con fechas controladas y se verificó:

- Alta de contado: condición persistida, sin vencimiento/días, sin pagos.
- Alta de crédito por días y por fecha: cálculo correcto del vencimiento y días.
- Rechazo de altas sin condición, días inválidos (0, -1, 1.5, texto), fecha igual o anterior; sin documentos parciales.
- Domingo por días: rechazo con mensaje; alternativa viernes aceptada.
- Domingo por fecha: aceptado y con días calculados.
- Modificación de vencimiento y recálculo de días.
- Reasignación de condición y modificación de contado: `409`.
- Duplicado de documento: `409` sin duplicar condición.
- Histórico: eliminación de su fila de condición para simular el estado previo; aparece en `condicionPago=PENDIENTE`; asignación inicial posterior; JSON original idéntico antes/después.
- Filtros por condición, rango de vencimiento y paginación; total estable entre páginas y elementos correctamente filtrados.
- Actualización adicional a domingo por `PUT`: `200`; fecha igual a emisión: `400`.

## 4. Criterios de aceptación

| ID | Escenario | Resultado | Evidencia |
|---|---|---|---|
| CA-01 | Cancelar selección de condición | **Cumplido** | UI no llama a la API; alerta “Documento no almacenado”. Integración: alta sin condición → 400 y sin registro parcial |
| CA-02 | Pago de contado | **Cumplido** | Alta `201`, condición `CONTADO`, sin vencimiento/días, sin pago efectivo |
| CA-03 | Crédito y cancelar configuración | **Cumplido** | El diálogo no envía hasta confirmar; cancelar limpia el objetivo y no persiste |
| CA-04 | Días válidos | **Cumplido** | `2026-11-01 + 30 = 2026-12-01`; unitarias, frontend e integración |
| CA-05 | Valores inválidos | **Cumplido** | 400 para vacío/0/-1/1.5/texto y validación UI |
| CA-06 | Vencimiento en domingo por días | **Cumplido** | Backend rechaza; UI ofrece viernes, lunes o modificar días; viernes aceptado |
| CA-07 | Fecha por DatePicker | **Cumplido** | Alta por fecha y días calculados (`44`) |
| CA-08 | Domingo por DatePicker | **Cumplido** | Alta con domingo aceptada tras confirmación UI; backend permite |
| CA-09 | Fecha inválida | **Cumplido** | 400 para fecha igual/anterior; sin registro parcial |
| CA-10 | Modificar vencimiento | **Cumplido** | `PUT` actualiza fecha y días; diálogo con DatePicker y confirmación |
| CA-11 | Cambiar condición registrada | **Cumplido** | `POST` de reasignación → 409; `PUT` sobre contado → 409; sin endpoint de borrado |
| CA-12 | Consultar condiciones | **Cumplido** | Listado y detalle exponen condición, emisión, días y vencimiento; tarjeta y badges |
| CA-13 | Error durante almacenamiento | **Cumplido** | Validaciones antes de escribir + un solo `SaveChangesAsync`; duplicado no deja condición parcial |
| CA-14 | Históricos sin condición | **Cumplido** | Fila ausente = pendiente; listado y filtro `PENDIENTE` lo identifican |
| CA-15 | Asignar a histórico | **Cumplido** | Asignación sin duplicar documento; JSON original idéntico |
| CA-16 | Filtros y paginación | **Cumplido** | Filtros server-side por condición/rango, `pageSize` y total estable |

## 5. Verificación manual de UI recomendada

No hay herramienta de automatización de navegador en el entorno. La compilación y la lógica están verificadas; se recomienda una pasada manual para:

1. Cargar un DTE y abrir el diálogo de condición; comprobar que no hay opción preseleccionada.
2. Cancelar y comprobar el aviso de no almacenamiento; repetir con la X, Escape y clic en el fondo.
3. Probar teclado: Tab, flechas en radios, foco en el diálogo, Escape y retorno de foco.
4. Probar en móvil/ventana estrecha: diálogo, selector de fecha nativo, resumen y botones.
5. Comprobar la advertencia de domingo y las tres alternativas por días, y las dos alternativas por fecha.
6. Abrir un histórico pendiente, asignarlo y confirmar que la tarjeta se actualiza.
7. Modificar el vencimiento, volver desde la confirmación y verificar que no se guarda hasta confirmar.
8. Revisar filtros, “Ver pendientes”, paginación y el estado vacío.

## 6. Limitaciones conocidas

- La obligatoriedad de condición en documentos nuevos se garantiza en la capa de aplicación; una inserción SQL directa podría omitirla. La UI/API no lo permiten.
- La regla `vencimiento > emisión` se valida en backend; no existe un trigger cruzado entre tablas. El `CHECK` de la tabla garantiza la coherencia condición/fecha.
- El máximo de días es 36 500 para evitar desbordes.
- Las advertencias de paquetes NuGet (MailKit/MimeKit/Pkcs) son preexistentes y ajenas a esta etapa.
- No se implementan pagos, abonos, saldos, mora, reportes ni notificaciones; `documento_pagos` sigue representando solo `resumen.pagos` del JSON.

## 7. Recomendaciones para la siguiente etapa

1. Definir la entidad de pagos/abonos (1:N con `documentos`), con monto, fecha, medio de pago y referencia.
2. Incorporar el saldo pendiente como cálculo derivado (total pagado vs. total del documento), sin almacenar redundancia.
3. Agregar índices y filtros por saldo/vencimiento cuando exista el registro efectivo de pagos.
4. Evaluar una restricción o trigger cruzado para `vencimiento > emisión` si se requiere defensa en profundidad.
