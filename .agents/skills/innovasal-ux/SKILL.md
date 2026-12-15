---
name: innovasal-ux
description: Diseña, revisa o ajusta vistas y componentes nuevos o existentes de INNOVASAL con español de El Salvador, accesibilidad, jerarquía visual, formato de importes, sistema visual de Stitch y pruebas de los flujos aprobados.
---

# UX de INNOVASAL

## Cinco criterios

1. **Claridad.** Nombra el campo, la acción y su objeto. Usa el vocabulario del módulo y conserva la nomenclatura DTE.
2. **Concisión.** Escribe mensajes breves en español de El Salvador. Usa una frase para el resultado y otra para el siguiente paso cuando haga falta.
3. **Accionabilidad.** Explica qué corregir, revisar o reintentar. Identifica el motivo de una acción deshabilitada junto al control.
4. **Consistencia.** Reutiliza componentes, patrones y estados aprobados. Distingue estados de revisión, versiones y vigencia comercial. Conserva las etiquetas de estado del módulo.
5. **Empatía.** Explica qué captura se conserva tras un error. Si el resultado es incierto, dilo y conserva la clave de la misma operación durante el reintento cuando el flujo la use.

## Formulario y lectura

- Usa etiquetas visibles y nombres accesibles. Coloca el error específico junto al campo, enlázalo por aria-describedby e indica el estado con aria-invalid. Enfoca el primer control inválido, incluido el selector visible, y actualiza el error cuando se corrija.
- Prueba la navegación por teclado, el foco visible, el regreso al control de origen y los anuncios de estado o error. Verifica contraste y legibilidad al ampliar.
- Ordena título, estado, acción principal y datos según la tarea. Agrupa información relacionada y destaca el total en el resumen financiero. Usa una tarjeta por elemento en ancho estrecho y la tabla en ancho amplio cuando el patrón existente lo permita.
- Conserva permisos, flujos, límites, componentes y reglas aprobadas. La referencia visual orienta la jerarquía y el espaciado. Respeta los contratos vigentes y registra aparte los hallazgos que requieren cambiar lógica.
- Muestra la identidad de un documento (referencia, versión, estado y vigencia) una sola vez en la cabecera o el título del modal. No la repitas en la barra de controles del contenido.
- Representa los importes en dólares con `$`, dos decimales y números tabulares; no uses el prefijo «USD» en el valor visible. Conserva el código de la moneda cuando no sea USD.

## Sistema visual

- Usa los diseños del proyecto Stitch «Diseño Visual de Presupuesto» como referencia de jerarquía, espaciado y componentes. Es una referencia visual: no agregues campos, acciones ni estados que no existan en el contrato o flujo vigente.
- En las pantallas que adoptan el sistema de Stitch, reutiliza sus tokens y componentes existentes: Inter, azul marino `#0B2241`, teal `#007078`, fondo `#F7F9FB`, superficie `#FFFFFF`, borde `#E2E8F0`, tarjetas de 16 px y controles de 8 px. Los tokens del tema están en `src/presentation/styles/index.css`.
- Reutiliza los componentes compartidos de `src/presentation/ui` (`PageHeader`, `Card`, `Button`, `Field`, `DialogShell`, `ActionCard`, `Tabs`, `Money`, `ListadoRegistros`) antes de crear variantes nuevas. Los componentes específicos del módulo viven en `src/presentation/presupuestos`.
- Los diálogos usan `DialogShell`; no dupliques overlay, cabecera, cierre ni pie. Usa `Money` o `formatMoney` para importes y `Tabs` para pestañas.

## Método

1. Reproduce el recorrido y anota la evidencia, el rol, el ancho y el resultado esperado.
2. Aplica el ajuste mínimo en el ámbito de la vista o componente. Reutiliza lo aprobado.
3. Prueba el recorrido real con datos sintéticos en ancho estrecho y amplio. Comprueba estados, recuperación, teclado y roles pertinentes. Si no hay credenciales, simula la API respetando su contrato y decláralo en el reporte. Registra los resultados y qué quedó fuera de la prueba.
