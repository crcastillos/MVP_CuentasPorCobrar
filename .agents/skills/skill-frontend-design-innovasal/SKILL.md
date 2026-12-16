---
name: skill-frontend-design-innovasal
description: "Diseña, revisa y ajusta interfaces de Cuentas por Cobrar (ERP INNOVASAL): propuestas visuales, formularios, listados, diálogos, microcopy y vistas de documentos. Usa esta skill solo en este repositorio."
---

# Diseño frontend de INNOVASAL

## Diseña según la tarea

- Identifica quién usa la vista, qué debe lograr y qué decisión se debe ver primero. Antes de construir una vista nueva o hacer un rediseño importante, define en pocas líneas la acción principal, la jerarquía, el comportamiento en móvil y los componentes que reutilizarás. Un ajuste puntual no necesita un plan aparte.
- Usa los datos o ejemplos que representen el flujo real sin exponer información privada. En el acceso público solo muestra marca, inicio de sesión y recuperación: no muestres DTE, saldos, clientes ni ejemplos de cartera, aunque sean ficticios.
- Da intención a tipografía, alineación, espacio y contraste. Reserva el énfasis visual para lo que ayude a decidir o actuar. Evita adornos, tarjetas idénticas sin jerarquía y animaciones que distraigan. Respeta la preferencia de movimiento reducido cuando agregues animación.
- No cambies reglas de negocio, roles, contratos, pasos ni componentes aprobados por una decisión visual. Si piden un mockup, entrégalo en un artefacto separado; no implementes el cambio ni publiques.

## Sistema y componentes del ERP

- El sistema visual aprobado manda. Usa «Diseño Visual de Presupuesto» de Stitch como referencia de jerarquía y espaciado, no como permiso para añadir funciones ni rediseñar otros módulos. Si necesitas consultar Stitch, usa el MCP disponible, no el navegador.
- Reutiliza los tokens de `src/presentation/styles/index.css`: Inter, azul marino `#0B2241`, teal `#007078`, fondo casi blanco `#F7F9FB`, superficie `#FFFFFF` y borde `#E2E8F0`. Donde aplique este sistema, tarjetas de 16 px y controles de 8 px. Usa colores semánticos junto a texto, no como única señal.
- Antes de crear variantes, reutiliza `PageHeader`, `Card`, `Button`, `Field`, `DialogShell`, `ActionCard`, `Tabs`, `Money` y `ListadoRegistros` de `src/presentation/ui`. Para diálogos usa `DialogShell`, sin duplicar overlay, cabecera, cierre ni pie. Conserva Tiptap donde ya se requiera edición de texto enriquecido; no inventes un editor.
- En selectores de catálogo nuevos o intervenidos, usa `Select2.tsx` compartido. Si hay código, muestra `(código) Nombre` en resultados y selección; permite buscar por ambos y guarda el identificador original. No reemplaces Select2 por un selector nativo ni agregues dependencias sin una necesidad comprobada. Evita recortes en móvil, escritorio y diálogos.
- En listados de registros conserva búsqueda, filtros y paginación. Usa tabla en ancho medio o amplio y una tarjeta de una columna por registro en ancho estrecho; ofrece atajos en móvil solo según el módulo y el rol. En historial conserva filtros de fechas, búsqueda sobre los registros cargados, limpiar filtros y actualizar.

## Texto, formularios y documentos

- Escribe en español claro de El Salvador. Evalúa claridad, concisión, accionabilidad, consistencia y empatía. Nombra acciones y objetos con el vocabulario del usuario; usa el mismo término en botón, estado y confirmación. No pongas «Próximamente» en la interfaz.
- Ante un error o estado vacío, indica qué ocurrió y qué se puede hacer. Explica el motivo confirmado junto a una acción deshabilitada; no inventes la causa. Conserva la captura y, si el flujo lo admite, la identidad de la operación al reintentar. Los detalles técnicos van en registros internos.
- Usa etiquetas visibles y accesibles. Vincula el error al campo con `aria-describedby`, marca `aria-invalid` y enfoca el primer control inválido visible. Comprueba teclado, foco visible, regreso al control de origen, anuncios de estado, contraste y zoom.
- Muestra referencia, versión, estado y vigencia una sola vez en la cabecera del documento. Usa `Money` o `formatMoney`: dólares con `$` y dos decimales, sin prefijo `USD`, y código para otras monedas. Conserva los valores decimales exactos cuando la API los ofrezca; no conviertas a `Number` si se pierde precisión. Alinea importes con números tabulares.
- Presupuestos: solo la versión aprobada y vigente se exporta o imprime. Una copia histórica queda para consulta. Conserva los permisos y la plantilla Carta (8.5 × 11), la paginación de impresión y el mismo documento para vista previa, descarga e impresión. No expongas datos internos en la copia comercial.

## Verificación

Reproduce el recorrido con el rol correcto. Aplica el cambio mínimo y revisa el resultado real en escritorio y móvil. Verifica teclado, estados, errores y recuperación, y compara capturas cuando la evaluación sea visual. Usa datos sintéticos; si simulaste la API o no pudiste verificar algo, indícalo sin darlo por probado.

Referencia de diseño: [frontend-design de Anthropic](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md). Adaptación redactada para el ERP; no requiere instalar la skill externa.
