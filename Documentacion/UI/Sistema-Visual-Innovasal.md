# Sistema visual de INNOVASAL Finanzas

La interfaz de la SPA tomó como referencia el proyecto Stitch «Diseño Visual de Presupuesto». La referencia es visual y de jerarquía; no agrega campos, estados ni acciones nuevas. El cambio es exclusivamente de presentación: no modifica endpoints, contratos, cálculos, permisos, reglas de sesión, PDF ni Excel.

## Fundaciones

- **Tipografía:** Inter en toda la aplicación. En `src/app/main.tsx` solo se importa Inter; `--font-display` y `--font-mono` resuelven a Inter para conservar la jerarquía y los usos existentes.
- **Paleta:** azul marino `#0B2241`, teal `#007078`, fondo `#F7F9FB`, superficie `#FFFFFF`, borde `#E2E8F0` y texto `#0F172A`, en los tokens semánticos de `src/presentation/styles/index.css`.
- **Superficie:** `app-backdrop` usa el fondo plano claro y se conserva para que las vistas previas de impresión sigan funcionando.
- **Formas:** tarjetas de 16 px, controles de 8 px, botones de 8 px y foco global con anillo teal.
- **Estados:** los badges de estado del presupuesto se apoyan en `Badge`; las alertas de SweetAlert usan los colores del tema y conservan la variante destructiva.

## Biblioteca compartida

La biblioteca vive en `src/presentation/ui`. Antes de crear un componente visual nuevo, se reutiliza una de estas piezas:

| Pieza | Uso principal |
|---|---|
| `PageHeader`, `Card`, `CardHeader`, `Badge` | Cabecera de vista, superficies e insignias. |
| `Button`, `IconButton` | Acciones; las variantes compartidas reemplazan a las variantes locales de Presupuestos. |
| `Field`, `controls.tsx`, `Select2`, `DatePicker` | Formularios, etiquetas, ayudas y errores accesibles. |
| `ActionCard` | Tarjetas de módulo, configuración y reportes, en disposición horizontal o vertical. |
| `Tabs` | Pestañas de la aplicación, acceso y perfil. |
| `DialogShell` | Base única de `Modal`, `FormDialog`, `AlertDialog`, `ConfirmDialog`, `ConfirmActionDialog` y `LoadingDialog` (overlay, foco, cierre y pie). |
| `ListadoRegistros`, `ListadoLocal`, `BarraListado`, `Pagination`, `Historial` | Listados, búsqueda, filtros e historial. |
| `States`, `KpiStrip`, `InfoNote`, `CollapsibleSection`, `Steps` | Estados, indicadores, notas y secciones plegables. |
| `Money`, `formatMoney` | Importes con `$`, dos decimales y números tabulares. |

Los componentes propios del presupuesto (por ejemplo, `EstadoPresupuestoBadge`) quedan en `src/presentation/presupuestos` y consumen las piezas compartidas. Se eliminaron `presupuestosUi.tsx`, las variantes `stitch*` y los tokens `stitch-*`.

## Reglas de composición

1. **Identidad única.** La referencia, versión, estado y vigencia de un documento se muestran en la cabecera o en el título del modal; no se repiten en la barra de controles del contenido.
2. **Importes.** Se representan en dólares con `$`, dos decimales y números tabulares. No se escribe «USD» en el valor visible. Los importes que llegan como cadena o `bigint` no se convierten a coma flotante. Las monedas distintas de USD conservan su código.
3. **Formularios.** Etiqueta visible y nombre accesible, error junto al campo, `aria-invalid` y foco en el primer error. Los controles usan `controlClassName` y los selectores la anatomía compartida de Select2.
4. **Diálogos.** Usan `DialogShell` con `role="dialog"` o `role="alertdialog"`, nombre accesible, cierre con Escape, foco inicial y regreso al control de origen. No se duplica overlay, cabecera, cierre ni pie.
5. **Acciones.** Las variantes de botón se eligen entre las compartidas (`primary`, `secondary`, `ghost`, `danger`, `info`, `success`); no se introducen tokens de color ajenos al tema.
6. **Referencia visual.** Los diseños de Stitch orientan jerarquía, espaciado y componentes, pero no son un contrato funcional. Se conservan textos, IDs, etiquetas, permisos y flujos usados por las pruebas.

## Cobertura de la migración

- **Shell y acceso:** `App`, cabecera, pie, menú principal, atajos, inicio de sesión, perfil y recuperación de acceso.
- **Presupuestos:** listado, alta, detalle, revisión, versiones, historial y vista previa. La vista previa conserva la identidad solo en la cabecera del diálogo.
- **Cuentas por cobrar y reportes:** pestañas, tarjetas de configuración y reportes, diálogos de reporte, listados y estados.
- **Catálogos y operación:** clientes, proveedores, compras, empresas, productos, bodegas, inventario y kardex consumen la misma base visual a través de los componentes compartidos. Los costos de inventario y kardex también usan el formato monetario común.
- **Documentos tributarios:** las pantallas de lectura y registrados conservan su flujo y sus componentes de carga, resumen y representación; los controles y diálogos usan la base compartida.

Los PDF fiscales y de reportes y los libros de Excel no se rediseñaron: mantienen su formato propio.

## Verificación

Comprobaciones ejecutadas sobre esta migración:

- TypeScript de aplicación y de configuración de herramientas (`tsconfig.app.json`, `tsconfig.node.json`).
- `npm run lint`: 0 errores; se conservan los 11 avisos preexistentes.
- `npm run copy:check -- --strict`, `npm run payments:check` y `npm run session:check`.
- Build de producción con Vite.
- Recorrido de interfaz con Playwright y API simulada: menú, perfil, pestañas, Presupuestos (listado, detalle, vista previa y alta), Configuraciones, Reportes, acceso y ancho móvil. Se verificó el fondo, la tipografía, los importes con `$` y la ausencia de desbordamiento horizontal en móvil.

No se regeneró la línea base visual real porque esta ronda no contó con credenciales locales del entorno de aceptación. Las capturas históricas de `Documentacion/UI/baseline` se conservan sin cambios.
