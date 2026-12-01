# Condiciones de pago — Análisis y diseño

> Etapa de Cuentas por Cobrar: asignación, modificación y consulta de la condición de pago de los DTE registrados. Complementa el diseño de `Documentacion/Stage-2/` (persistencia y API base). Esta etapa **no** implementa pagos, abonos ni saldos.

## 1. Objetivo

Incorporar al flujo de registro de documentos una condición de pago obligatoria (`Contado` o `Crédito`), configurar el vencimiento del crédito, permitir su modificación controlada y consultar/filtrar la información, preservando el JSON original y la integridad transaccional.

## 2. Estado actual analizado

- **Frontend:** React 19 + TypeScript + Vite + Tailwind 4. `LeerDte` carga y valida JSON; `DteRegistrados` consulta, abre y elimina documentos. El cliente HTTP propio está en `src/infrastructure/http/client.ts`.
- **Backend:** ASP.NET Core 10, Clean Architecture (`Domain`, `Application`, `Infrastructure`, `Api`), EF Core + Npgsql/PostgreSQL, FluentValidation, Identity/JWT.
- **Persistencia existente:** `Documento` guarda la identificación aplanada, partes, totales, el JSON original (`jsonb`) y su hash SHA-256. La ingesta (`DocumentService.IngestAsync`) normaliza y guarda en una sola operación.
- **Fecha de emisión:** `identificacion.fecEmi` del JSON, validada como `yyyy-MM-dd` y mapeada a `Documento.FechaEmision` (`DateOnly`). **Es la única fecha de referencia para calcular el vencimiento.**
- **Reutilización:** `Documento`, `IAppDbContext`, `DocumentoPago` (pagos declarados en el JSON; no pagos efectivos), middleware de excepciones, DTOs, paginación y filtros existentes.
- **Catálogos:** `condiciones_operacion` contiene `1=Contado`, `2=A crédito`, `3=Otro` y proviene del catálogo del MH. No se reutiliza para la condición administrativa porque admite `Otro` y no debe alterarse desde esta funcionalidad.

## 3. Modelo de datos

### 3.1 Nueva entidad

`DocumentoCondicionPago` → tabla `documento_condiciones_pago`.

| Columna | Tipo | Restricción |
|---|---|---|
| `id` | `BIGINT` identity | PK |
| `documento_id` | `BIGINT` | FK → `documentos.id`, `ON DELETE CASCADE`, **UNIQUE** |
| `condicion` | `VARCHAR(10)` | `CONTADO` o `CREDITO`, `CHECK` |
| `fecha_vencimiento` | `DATE` | Nula para contado; obligatoria para crédito |
| `created_at` | `TIMESTAMPTZ` | Auditoría de creación |
| `updated_at` | `TIMESTAMPTZ` | Auditoría de modificación |

```mermaid
erDiagram
    DOCUMENTOS ||--o| DOCUMENTO_CONDICIONES_PAGO : "tiene (1:1 opcional)"
    DOCUMENTOS {
        bigint id PK
        date fecha_emision
        jsonb json_original
    }
    DOCUMENTO_CONDICIONES_PAGO {
        bigint id PK
        bigint documento_id FK
        varchar condicion
        date fecha_vencimiento
        timestamptz created_at
        timestamptz updated_at
    }
```

### 3.2 Decisiones

1. **Relación 1:1 opcional, no columnas en `documentos`.** La ausencia de fila representa “pendiente de asignación” en históricos, sin usar valores ficticios ni backfill.
2. **Enum persistido como texto + `CHECK`, sin catálogo CRUD.** Solo existen dos valores estructurales; no hay mantenimiento funcional previsto y el catálogo del MH no es adecuado. La integridad se protege en base de datos.
3. **Días de crédito calculados, no almacenados.** `dias = fecha_vencimiento - fecha_emision`. Al cambiar el vencimiento, los días se actualizan solos y no pueden quedar contradictorios.
4. **Fecha de vencimiento `DATE`.** Sin hora ni zona horaria.
5. **Auditoría con `created_at`/`updated_at`.** Sigue la convención existente; no se agregan columnas de usuario porque el proyecto no las usa en documentos.
6. **Borrado en cascada.** No existe endpoint para eliminar la condición por separado. Al eliminar el documento, la condición se elimina con él.
7. **Índices justificados:** único en `documento_id` (garantiza una sola condición), y no únicos en `condicion` y `fecha_vencimiento` (filtros de consulta).
8. **Restricción de coherencia:**
   ```sql
   (condicion = 'CONTADO' AND fecha_vencimiento IS NULL)
   OR (condicion = 'CREDITO' AND fecha_vencimiento IS NOT NULL)
   ```
9. **Futuro de pagos:** los pagos/abonos serán una entidad 1:N nueva que referenciará `documentos.id` (y opcionalmente la condición). No se reutiliza `documento_pagos`, que representa `resumen.pagos` del JSON.

## 4. Reglas de negocio implementadas

- La condición es obligatoria en todo documento nuevo; no hay valor predeterminado en la UI.
- `Contado`: no tiene fecha de vencimiento ni días; **no registra un pago efectivo**.
- `Crédito`: exige modalidad `DIAS` o `FECHA`.
  - Por días: entero positivo (máximo 36 500), suma los días a la fecha de emisión.
  - Por fecha: `DATE` estrictamente posterior a la emisión; se permiten fechas anteriores a hoy (históricos).
  - El backend recalcula y valida; el frontend solo previsualiza.
- **Domingo:**
  - Por días: el backend rechaza la fecha calculada; la UI obliga a elegir viernes anterior, lunes siguiente o modificar los días. Las alternativas se calculan dinámicamente y el viernes se deshabilita si no es posterior a la emisión.
  - Por fecha: se permite con advertencia y confirmación explícita en la UI.
- La condición registrada no se puede cambiar de contado a crédito ni viceversa.
- La fecha de emisión no se modifica.
- Los días no se editan directamente en la modificación; se derivan de la nueva fecha.
- No se puede eliminar la condición asociada desde la aplicación.
- Documentos históricos sin condición se identifican como pendientes y pueden recibirla mediante el mismo flujo de asignación.

## 5. Contratos y separación de responsabilidades

- **Domain:** entidad `DocumentoCondicionPago`, enum `CondicionPago`, excepción `ConflictException`.
- **Domain** contiene `CondicionPagoCalculator` y las reglas de vencimiento.
- **Application** contiene los DTOs, los validadores FluentValidation y los casos de uso en `DocumentService`.
- **Infrastructure:** configuración EF, migración, restricciones e índices.
- **Api:** endpoints, validación de forma, autenticación y mapeo de errores.
- **Frontend:** utilidades puras en `src/domain/payments/paymentTerms.ts`, componentes en `src/presentation/payments/` y `src/presentation/ui/`.

## 6. Componentes reutilizables

### Backend
- `CondicionPagoCalculator`: cálculo de vencimiento/días, domingo y validaciones.
- DTOs de solicitud/respuesta y validadores compartidos entre creación y asignación.
- Mapper de días y códigos dentro de `DocumentService`.

### Frontend
- `PaymentConditionSelector`: selección sin valor predeterminado.
- `CreditDaysInput`: días enteros + vencimiento calculado.
- `DatePicker`: fecha nativa accesible, solo fecha, `min` posterior a emisión.
- `SundayWarning`: advertencia y alternativas dinámicas.
- `PaymentTermsPreview`: resumen en vivo.
- `PaymentConditionDialog`: registro y asignación a históricos.
- `EditDueDateDialog`: modificación con confirmación interna.
- `PaymentTermsCard` y `PaymentConditionBadge`: consulta e indicadores.
- `FormDialog` y `Field`: base accesible para los formularios.

## 7. Flujos de UI

1. **Registro:** cargar/validar JSON → “Guardar en servidor” → diálogo de condición → (si crédito) configuración → resumen → guardar. Cancelar cierra sin llamar a la API e informa que el documento no se almacenó.
2. **Asignación a histórico:** abrir documento pendiente → “Asignar condición de pago” → mismo diálogo → guardar.
3. **Modificación:** documento al crédito → “Modificar vencimiento” → DatePicker → advertencia de domingo si aplica → confirmación → guardar.
4. **Consulta:** filtros de condición, emisión y vencimiento; botón “Ver pendientes” para históricos; badges y tarjeta de detalle.

## 8. Límites de esta etapa

No se implementan pagos totales/parciales, abonos, saldos, antigüedad, mora, intereses, notificaciones, conciliaciones ni reportes. Tampoco se muestran estados “Pagado”, “Abonado” o “Saldo pendiente”.

## 9. Referencias

- [API y migración](02-API-Y-MIGRACION.md)
- [Pruebas y aceptación](03-PRUEBAS-Y-ACEPTACION.md)
- [Diseño previo del backend](../Stage-2/10-ARQUITECTURA-GENERAL.md)
