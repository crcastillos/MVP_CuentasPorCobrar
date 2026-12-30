---
name: skill-frontend-design-innovasal
description: "Diseña, revisa y ajusta interfaces de Cuentas por Cobrar (ERP INNOVASAL): propuestas visuales, formularios, listados, diálogos, microcopy y vistas de documentos. Usa esta skill solo en este repositorio."
---

# Diseño frontend de INNOVASAL

Las reglas de negocio, datos y seguridad viven en las [Reglas del ERP](../../../Documentacion/Reglas-ERP-INNOVASAL.md) (IDs `R-*`); esta skill solo cubre cómo se presentan.

## Proceso (proporcionado a la tarea)

- Elige la solución más sencilla que cumpla el caso aprobado (R-SPEC-04): solo los campos, acciones y controles necesarios. Reutiliza componentes y preserva seguridad, integridad, accesibilidad y reglas aprobadas.
- Design Thinking proporcionado: usuario y rol, tarea, contexto y decisión principal; revisa el recorrido existente y valida el resultado. Para una vista nueva o rediseño importante define brevemente jerarquía, móvil y componentes. Un ajuste puntual no necesita un plan aparte.
- Usa datos o ejemplos representativos sin exponer información privada.
- Da intención a tipografía, escala, alineación, espacio y contraste. Agrupa por tarea y orden de lectura; destaca lo necesario para decidir; evita monotonía, adornos y tarjetas idénticas sin jerarquía. Respeta movimiento reducido.

## Prohibiciones

- No cambies reglas de negocio, roles, contratos, pasos ni componentes aprobados por una decisión visual.
- Si piden un mockup, entrégalo en un artefacto separado; no implementes el cambio ni publiques.
- En el acceso público solo muestra marca, inicio de sesión y recuperación: no muestres DTE, saldos, clientes ni ejemplos de cartera, aunque sean ficticios.
- No pongas «Próximamente». No dependas solo del color.

## Índice de detalle (lee solo lo que toque)

| Si trabajas en… | Lee |
| --- | --- |
| Tokens, componentes, selectores, listados | [sistema-y-componentes.md](references/sistema-y-componentes.md) |
| Botones, jerarquía de acciones, color con significado | [jerarquia-de-acciones.md](references/jerarquia-de-acciones.md) |
| Texto, formularios, importes, errores, auditoría | [texto-formularios.md](references/texto-formularios.md) |
| Cabecera de documento, Carta, impresión | [documentos.md](references/documentos.md) |
| Usabilidad, semántica, rutas del dato | [semantica-y-navegacion.md](references/semantica-y-navegacion.md) |
| Términos y patrones de microcopy | [glosario-microcopy.md](references/glosario-microcopy.md) |
| Antes de entregar | [verificacion.md](references/verificacion.md) |
