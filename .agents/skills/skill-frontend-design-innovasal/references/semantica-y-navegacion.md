# Usabilidad, semántica y rutas del dato

Detalle de la skill [skill-frontend-design-innovasal](../SKILL.md). Base de conocimiento, sin verificar contra la fuente: heurísticas de Nielsen (1994), ISO 9241-11:2018, WCAG 2.2 AA y WAI-ARIA APG. Para componentes usa shadcn/ui y los de `src/presentation/ui` (ver [sistema-y-componentes.md](sistema-y-componentes.md)).

## Heurísticas aplicadas (criterio comprobable)

- **Visibilidad del estado.** Toda acción asíncrona muestra carga, éxito o error visibles; el estado de un documento aparece con texto, no solo color.
- **Prevención de errores.** Restringe lo capturable (importes, fechas, códigos) antes de enviar; deshabilita con causa explicada, no en silencio.
- **Reconocer antes que recordar.** Muestra contexto (documento, cliente, empresa) en el diálogo donde se decide; no obligues a recordar cifras de otra pantalla.
- **Acciones destructivas.** Confirma nombrando el objeto y la consecuencia («¿Eliminar este documento?»); el botón repite el verbo; Cancelar siempre disponible.
- **Control y recuperación.** Ante error se conserva la captura y se ofrece reintentar.
- **No pedir dos veces el mismo dato** (WCAG 2.2 3.3.7): reutiliza lo ya capturado en el flujo.

## Semántica y accesibilidad

- HTML nativo antes que ARIA: `button` para acciones, `a` para navegar, `label` ligado al control, `ul`/`ol` para listas.
- Un `h1` por vista y encabezados sin saltar niveles; regiones `main` y `nav`.
- Tablas con `th` y `scope`; en tarjetas móviles, cada dato con su etiqueta visible.
- Controles solo con ícono llevan nombre accesible (`aria-label`).
- WCAG 2.2 AA: objetivo táctil mínimo 24×24 px, foco visible y no oculto por barras fijas, contraste suficiente, nunca solo color.

## Rutas del dato

- Cada cifra debe poder rastrearse: indica de qué documento, cobro, abono o nota proviene y enlaza al origen cuando el rol lo permite.
- Desde un listado de saldos se llega al detalle y de ahí al origen del saldo, sin pasos ocultos.
- Mantén visibles empresa y rol activos; no mezcles datos de otra empresa.
- Tras guardar, di qué ocurrió y dónde ver el resultado («Cobro registrado»); conserva filtros y posición al volver.
- El título de la vista coincide con la entrada del menú que la abrió.
- Jerarquía por pantalla: título, decisión principal y cifra clave primero; detalle y auditoría después, plegables.
- Las reglas de dinero, fechas y datos son las de [R-DATOS-03 y R-DATOS-04](../../../../Documentacion/Reglas-ERP-INNOVASAL.md); esta guía solo fija cómo se muestran.
