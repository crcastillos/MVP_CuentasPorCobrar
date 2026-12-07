# Guía de componentes — primitivas de presentación

Referencia rápida de `src/presentation/ui`. No sustituye a la guía de contenido
(`Guia-Contenido.md`). Todas las primitivas son presentacionales: no llaman a la
API ni cambian reglas de negocio.

## Estados

- `LoadingState({ label, size?, className? })`: `<p role="status">`. Usar en
  listas, paneles y modales mientras carga un dato.
- `ErrorState({ message, onRetry?, retryLabel?, size?, variant?, className? })`:
  `variant="inline"` (por defecto) o `variant="boxed"` para regiones propias.
  Siempre `role="alert"`; el reintento es opcional y nunca cambia el mensaje.
- `EmptyState({ title, description?, icon?, action?, size?, className? })`: con
  solo `title` renderiza una línea; con descripción/icono/acción compone bloque.

## Formularios

- `Field({ label, htmlFor?, hint?, error?, required?, labelStyle?, children })`:
  si hay `htmlFor`, la etiqueta es `<label>`; si no, el grupo se nombra con
  `aria-labelledby`. `labelStyle="plain"` conserva el estilo de Login.
- `DatePicker` y `CreditDaysInput` ya consumen `Field` y exponen
  `aria-describedby`/`aria-invalid`.
- `Select2` gestiona su propio `aria-label`; el placeholder usa el token de
  texto.

## Diálogos

- `FormDialog`: foco inicial, trampa de Tab, Escape, bloqueo de scroll y
  restauración; admite `returnFocusTo` (elemento o ref) y `suspended` para
  diálogos anidados.
- `Modal`: mismo foco que `FormDialog`, sin footer.
- `ConfirmDialog`, `AlertDialog`, `ConfirmActionDialog`: alertdiálogos con foco
  gestionado e ids únicos (`useId`).
- `LoadingDialog`: informativo; no captura foco (operación corta).

## Navegación y estructura

- `PageHeader`, `SectionHeader`, `CollapsibleSection`, `KpiStrip`, `InfoNote`.
- `MarcoReporte`: marco de los reportes; `pagina` los muestra como página con
  «Volver a reportes» y sin `pagina` conserva el diálogo. Los detalles cortos
  (abonos, retención) siguen siendo diálogos sobre la página.
- `Card`, `CardHeader`, `Badge` (6 tonos).
- `Button` (7 variantes), `IconButton` (exige `label`).
- `Steps`: indicador de progreso; no es interactivo.

## Reglas

- No crear una abstracción sin al menos tres usos reales.
- Mantener los nombres accesibles y las cadenas que usa el E2E (véase la tabla
  de contrato del plan).
- Los colores salen de `@theme` (`index.css`); evitar literales hex nuevos.
