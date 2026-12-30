# Verificación de interfaz

Detalle de la skill [skill-frontend-design-innovasal](../SKILL.md).

Reproduce el recorrido real con el rol y empresa correctos en escritorio y móvil. Comprueba jerarquía, acciones y estados, carga, vacíos, errores y recuperación; verifica teclado, foco, contraste, escalado o zoom, desbordes y coherencia entre tabla y tarjetas. Aplica el cambio mínimo y compara capturas cuando corresponda. Usa datos sintéticos; distingue API o sesión simulada de integración real y declara lo no verificado. No afirmes contraste, fidelidad o accesibilidad medidos sin evidencia.

Referencia de diseño: [frontend-design de Anthropic](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md). Adaptación redactada para el ERP; no requiere instalar la skill externa.

## Criterios de usabilidad comprobables

Antes de entregar, confirma cada punto (ver [semantica-y-navegacion.md](semantica-y-navegacion.md)):

1. La acción principal es evidente y única por pantalla; los roles de botón siguen [jerarquia-de-acciones.md](jerarquia-de-acciones.md).
2. Carga, éxito, vacío y error tienen mensaje visible con el patrón del [glosario](glosario-microcopy.md).
3. Un error conserva la captura y el foco va al primer campo inválido.
4. La acción destructiva pide confirmación que nombra el objeto.
5. Toda cifra de saldo se puede rastrear a su origen y no mezcla empresas.
6. Todo se completa con teclado, con foco visible y objetivos de al menos 24×24 px.
7. El estado se entiende sin color (texto o ícono).
8. En móvil se conservan los mismos datos que en la tabla.
