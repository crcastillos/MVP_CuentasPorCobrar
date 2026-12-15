# Menú principal — Navegación por módulos

> Nota: este documento conserva detalles históricos del menú inicial. El menú vigente, sus módulos y la biblioteca visual están descritos en [Sistema-Visual-Innovasal.md](Sistema-Visual-Innovasal.md).

La SPA inicia en un **menú principal** al que se accede justo después de iniciar sesión o de restaurar la sesión. Cada módulo se presenta como una **tarjeta**: el texto descriptivo (título + descripción) va a la **izquierda** y el icono semántico a la **derecha**.

## Módulos

| Tarjeta | Descripción | Icono | Estado |
|---|---|---|---|
| Cuentas por cobrar | Registra DTE, consulta saldos, cobros, retenciones, notas de crédito y reportes. | `CashIcon` | Disponible |
| Compras | Registro de compras. | `CartIcon` | Deshabilitada (sin vista aún) |
| Configuraciones | Formas de pago e instituciones bancarias de toda la aplicación. | `GearIcon` | Disponible |

## Flujo de navegación

```
Inicio de sesión → Menú principal
  ├─ Cuentas por cobrar → sub-navegación: Leer DTE | DTE Registrados | Reportes
  ├─ Compras             → tarjeta deshabilitada (sin vista aún)
  └─ Configuraciones     → tarjetas → modal por configuración (carga bajo demanda)

Cada módulo navegable → “Volver al menú principal”
```

La sub-navegación de **Cuentas por cobrar** conserva los tabs existentes (`Leer DTE`, `DTE Registrados`, `Reportes`). El estado de navegación es local (sin router): recargar la página vuelve al menú principal, igual que antes volvía a “Leer DTE”.

## Configuraciones: tarjetas y modales

Al entrar en **Configuraciones** solo se muestran dos **tarjetas**; no se consulta ningún dato hasta que el usuario abre una.

| Tarjeta | Contenido del modal | Icono |
|---|---|---|
| Formas de pago | Activar o desactivar las formas de pago disponibles al registrar cobros. | `CreditCardIcon` |
| Instituciones bancarias | Agregar, editar y eliminar bancos del catálogo. | `BankIcon` |

- **Carga bajo demanda**: `useLecturaFinanciera` se monta dentro del panel del modal, por lo que la petición parte únicamente al seleccionar una tarjeta.
- Cada configuración se administra en una **ventana modal** (`FormDialog`) independiente, no en la vista del módulo.
- **Semántica de color y forma**: filas neutras con icono `sky` para activo y `mist`/slate para inactivo; píldoras `rounded-full` teal = activa y slate = inactiva; botón `info` (sky) para activar, neutro para desactivar y `danger` para eliminar; icono por forma de pago según su código.
- El alta y edición de bancos se resuelve con un formulario en línea dentro del mismo modal (sin diálogos anidados).

## Accesibilidad y responsividad

- Cada tarjeta expone un `aria-label` con el nombre exacto del módulo y enlaza su descripción con `aria-describedby`.
- La tarjeta “Compras” permanece `disabled` porque aún no tiene vista asociada.
- La cuadrícula es responsiva: 1 columna en móvil, 2 en tablet y 3 en escritorio (`grid-cols-1 sm:grid-cols-2 xl:grid-cols-3`).

## Archivos

- `src/presentation/layout/MainMenu.tsx` (nuevo)
- `src/presentation/receivables/ConfiguracionesCobros.tsx` (tarjetas + modales con carga bajo demanda)
- `src/presentation/ui/Button.tsx` (variante `success`)
- `src/presentation/ui/Icons.tsx` (`GearIcon`, `CartIcon`, `BankIcon`)
- `src/app/App.tsx` (navegación por `Vista` y `PestanaCobros`)
- `scripts/check-cobros-api.mjs` (recorrido E2E actualizado al menú y a los modales de configuración)
