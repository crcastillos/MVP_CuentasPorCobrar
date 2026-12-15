# Mejora de UI/UX — Vistas y reportes

> Nota: esta guía describe una iteración anterior. La identidad visual vigente y la biblioteca de componentes están documentadas en [Sistema-Visual-Innovasal.md](Sistema-Visual-Innovasal.md).

Implementación del plan de jerarquía visual, densidad, color semántico y UX Writing.
Alcance exclusivamente presentacional: no se modificaron endpoints, hooks de datos, dominio ni cálculos de reportes.

## Qué se implementó

### Fundaciones
- Nuevo módulo de primitivos en `src/presentation/ui/Layout.tsx`:
  - `PageHeader`: título de página, contexto breve y acciones.
  - `SectionHeader`: encabezado compacto con acento lateral.
  - `CollapsibleSection`: sección plegable accesible (`aria-expanded` / `aria-controls`).
  - `KpiStrip`: franja de indicadores clave.
  - `InfoNote`: nota semántica info/éxito/advertencia/error.
  - `Toolbar`: barra compacta para listados y reportes.
- `CardHeader` más compacto (`py-2.5`, título 14 px, descripción 11 px).
- `Steps` en una sola línea con scroll horizontal en móvil y círculos de 20 px.
- Token `--color-help` (`#5b6b80`) para texto de ayuda con mejor contraste; las etiquetas pequeñas dejaron de usar `slate-soft`.

### Navegación y vistas
- Navegación de módulos como tabs con indicador inferior, sin píldoras grandes.
- `Leer DTE`: `PageHeader`, ayuda más breve, barra de guardado compacta y estado vacío reducido.
- `DTE registrados`:
  - `PageHeader` y stepper compacto sin tarjeta.
  - Filtros principales visibles (Cliente, Número de DTE, Condición).
  - Filtros avanzados (código, emisión y vencimiento) en acordeón.
  - Chips de filtros activos con acción para quitarlos.
  - Listado con encabezado “Resultados” y contador.
  - Detalle con resumen compacto, condición de pago y cuenta por cobrar.
  - Acción de representación gráfica en una barra compacta.
  - Metadatos largos del DTE dentro de “Ver datos completos”.
- `DocumentSummary`: encabezado más bajo, tres datos visibles (emisor, receptor, emisión) y detalles secundarios plegables.
- `PaymentTermsCard`: textos y etiquetas más breves; copy actualizado a la gestión actual de cobros.
- `Cuentas por cobrar`: `KpiStrip` con saldo, total, cobros y vencimiento; acciones y tabs separadas.
- `Configuraciones`: `PageHeader` fuera de la tarjeta, tabs compactos y filas más densas.
- `Reportes`: `PageHeader`, tarjetas compactas con enlace “Abrir reporte”, filtros plegables y resultados con encabezado compacto.
- Modales de reportes: filtros en acordeón, metadatos en 10.5–11 px y descargas compactas.

### Reportes Excel
- Títulos de 12 px y 20 px de alto (antes 14 px y 26–28 px).
- Marca en 9–10 px, metadatos en 14 px de alto.
- Bandas de sección de 18–20 px (antes 22–32 px).
- Cabeceras de tabla de 18 px y filas de datos más ajustadas.
- Sin cambios en columnas, datos, filtros, totales ni formatos numéricos.

### Reportes PDF
- Título “Resumen de venta” (sin “ejecutivo”) a 16 px.
- `paddingTop` reducido de 66–78 px a 38–50 px.
- Bloque de identificación del resumen de venta en dos columnas, con datos principales y metadatos en una cuadrícula 2×2.
- Secciones de 10.5–11 px y márgenes reducidos.
- Tablas y bloques de identificación más compactos.
- El PDF fiscal del DTE (`DocumentHeader`) no se rediseñó: su estructura responde al formato tributario.

## Archivos principales
- `src/presentation/ui/Layout.tsx` (nuevo)
- `src/presentation/ui/Card.tsx`
- `src/presentation/ui/Steps.tsx`
- `src/presentation/styles/index.css`
- `src/app/App.tsx`
- `src/presentation/documents/screens/LeerDte.tsx`
- `src/presentation/documents/screens/DteRegistrados.tsx`
- `src/presentation/documents/components/DocumentSummary.tsx`
- `src/presentation/documents/components/DteCard.tsx`
- `src/presentation/documents/components/UploadPanel.tsx`
- `src/presentation/payments/PaymentTermsCard.tsx`
- `src/presentation/receivables/CuentasPorCobrarPanel.tsx`
- `src/presentation/receivables/ConfiguracionesCobros.tsx`
- `src/presentation/reportes/Reportes.tsx`
- `src/presentation/reportes/ReporteGeneralModal.tsx`
- `src/presentation/reportes/ReporteRetencionesModal.tsx`
- `src/infrastructure/pdf/reporteVentaPdf.tsx`
- `src/infrastructure/pdf/reporteGeneralVentasPdf.tsx`
- `src/infrastructure/pdf/reporteRetencionesPdf.tsx`
- `Backend/TributoSV.Infrastructure/Reports/ReporteVentaExcel.cs`
- `Backend/TributoSV.Infrastructure/Reports/ReporteGeneralVentasExcel.cs`
- `Backend/TributoSV.Infrastructure/Reports/ReporteRetencionesExcel.cs`

## Capturas
- `Documentacion/UI/leer-dte.png`
- `Documentacion/UI/dte-registrados-lista.png`
- `Documentacion/UI/dte-registrados-detalle.png`
- `Documentacion/UI/dte-registrados-mobile.png`
- `Documentacion/UI/reportes.png`
- `Documentacion/UI/reporte-general-modal.png`
- `Documentacion/UI/configuraciones.png`
- `Documentacion/UI/reporte-general.pdf`
- `Documentacion/UI/resumen-venta-compacto.pdf`
- `Documentacion/UI/resumen-venta-compacto.png`

Las capturas se generaron con una base de datos temporal y datos de ejemplo; no contienen información real.

## Verificación
- `tsc -b`: sin errores.
- `oxlint`: 0 errores (11 advertencias previas de reglas react).
- `vite build`: correcto.
- `dotnet build Backend/TributoSV.slnx`: 0 errores, 0 advertencias.
- `dotnet test`: 31 pruebas superadas.
- Revisión visual con Chromium en 1440 px y 390 px.
- PDF de resumen de venta generado y revisado en el visor de Edge: encabezado compacto y título sin “ejecutivo”.
- Excel generado y verificado con `openpyxl`: título 20 px, metadatos 14 px, bandas 18–20 px.

## Pendientes opcionales
- Convertir el detalle de DTE en modal/sheet dedicado en móvil (hoy se muestra debajo del listado).
- Extraer un `ReportHeader` compartido para los tres PDF, si se quiere evitar duplicación de estilos.
- Congelar paneles en los Excel de resumen general y venta (hoy solo retenciones lo hace).
