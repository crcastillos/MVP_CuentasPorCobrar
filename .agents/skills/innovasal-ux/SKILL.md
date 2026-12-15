---
name: innovasal-ux
description: Diseña, revisa o ajusta vistas y componentes nuevos o existentes de INNOVASAL con español de El Salvador, accesibilidad, jerarquía visual y pruebas de los flujos aprobados.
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

## Método

1. Reproduce el recorrido y anota la evidencia, el rol, el ancho y el resultado esperado.
2. Aplica el ajuste mínimo en el ámbito de la vista o componente. Reutiliza lo aprobado.
3. Prueba el recorrido real con datos sintéticos en ancho estrecho y amplio. Comprueba estados, recuperación, teclado y roles pertinentes. Registra los resultados y qué quedó fuera de la prueba.
