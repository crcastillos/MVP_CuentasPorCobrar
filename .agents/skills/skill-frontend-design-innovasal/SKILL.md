---
name: skill-frontend-design-innovasal
description: "Diseña, revisa y ajusta interfaces de Cuentas por Cobrar (ERP INNOVASAL): propuestas visuales, formularios, listados, diálogos, microcopy y vistas de documentos. Usa esta skill solo en este repositorio."
---

# Diseño frontend de INNOVASAL

## Diseña según la tarea

- Elige la solución más sencilla que cumpla el caso aprobado; incluye solo los campos, acciones y controles necesarios, sin hipótesis ni variantes por si acaso. Reutiliza componentes y preserva seguridad, integridad, accesibilidad y reglas aprobadas.

- Aplica Design Thinking de forma proporcionada: identifica usuario y rol, tarea, contexto y decisión principal; revisa el recorrido existente y valida el resultado. Para una vista nueva o rediseño importante define brevemente jerarquía, móvil y componentes. Un ajuste puntual no necesita un plan aparte.
- Usa datos o ejemplos representativos sin exponer información privada. En el acceso público solo muestra marca, inicio de sesión y recuperación: no muestres DTE, saldos, clientes ni ejemplos de cartera, aunque sean ficticios.
- Da intención a tipografía, escala, alineación, espacio y contraste. Agrupa la información por tarea y orden de lectura; destaca lo necesario para decidir y evita monotonía, adornos y tarjetas idénticas sin jerarquía. Respeta movimiento reducido.
- No cambies reglas de negocio, roles, contratos, pasos ni componentes aprobados por una decisión visual. Si piden un mockup, entrégalo en un artefacto separado; no implementes el cambio ni publiques.

## Sistema y componentes del ERP

- El sistema visual aprobado manda. Usa «Diseño Visual de Presupuesto» de Stitch como referencia de jerarquía y espaciado, no como permiso para añadir funciones ni rediseñar otros módulos. Si necesitas consultar Stitch, usa el MCP disponible, no el navegador.
- Reutiliza los tokens de `src/presentation/styles/index.css`: Inter, azul marino `#0B2241`, teal `#007078`, fondo casi blanco `#F7F9FB`, superficie `#FFFFFF` y borde `#E2E8F0`. Donde aplique este sistema, tarjetas de 16 px y controles de 8 px.
- Antes de crear variantes, reutiliza `PageHeader`, `Card`, `Button`, `Field`, `DialogShell`, `ActionCard`, `Tabs`, `Money` y `ListadoRegistros` de `src/presentation/ui`, y los primitivos shadcn existentes cuando corresponda. Para diálogos usa `DialogShell`, sin duplicar overlay, cabecera, cierre ni pie. Conserva Tiptap donde ya se requiera edición de texto enriquecido; no inventes un editor.
- En selectores de catálogo nuevos o intervenidos, verifica el componente compartido vigente: `Combobox.tsx` ofrece búsqueda compatible con el comportamiento requerido de Select2 mediante shadcn. No dupliques selectores, no sustituyas un selector buscable aprobado por uno nativo ni agregues dependencias sin una necesidad comprobada. Cuando haya código, muestra `(código) Nombre` en resultados y selección, permite buscar por ambos y conserva el identificador original, incluidos sus ceros. Comprueba teclado, etiqueta, foco, resultados y recortes en móvil, escritorio y diálogos.
- En listados conserva búsqueda, filtros y paginación. Usa tabla en ancho medio o amplio y una tarjeta de una columna por registro en ancho estrecho; ofrece atajos en móvil según módulo y rol. En historial conserva filtros de fechas, búsqueda sobre los registros cargados, limpiar filtros y actualizar.

## Texto, formularios y documentos

- Aplica UX Content Writing en español claro de El Salvador: claridad, concisión, accionabilidad, consistencia y empatía. Usa el mismo término en botón, estado y confirmación; elige verbos y objetos inequívocos. No pongas «Próximamente».
- Distingue condición documentada, estado y acción: un documento o su condición no prueba por sí solo un pago. Usa texto con color e ícono cuando aporte; nunca dependas solo del color. En los flujos aprobados, abono azul suave, saldo naranja suave y aprobación verde; conserva su significado y contraste sin convertir ejemplos en reglas de negocio generales.
- Agrupa importes, contexto y detalles según la decisión. Usa `Money` o `formatMoney`: dólares con `$` y dos decimales, sin prefijo `USD`, y código para otras monedas. Conserva la moneda y cadenas decimales exactas de la API; no pases por `Number` si se pierde precisión. Alinea cifras tabulares; distingue explícitamente un valor desconocido de cero. Conserva fechas civiles sin desplazamientos y muestra instantes auditados en la zona horaria correspondiente.
- Captura campos, evidencia y confirmaciones solo según el flujo y contrato autorizados; no infieras pagos, saldos, recepciones ni identidades. Restringe importes y validaciones de escritura y pegado conforme al contrato, con teclado móvil adecuado; la API mantiene su propia validación. Evita confirmaciones duplicadas y conserva la identidad de operación en reintentos cuando el flujo lo admita.
- Ante error, advertencia o vacío, indica qué ocurrió y qué hacer en lenguaje breve y amigable. Ofrece una acción de recuperación cuando proceda, explica la causa confirmada de una acción deshabilitada y conserva la captura. Los detalles técnicos van en registros internos.
- Usa etiquetas visibles y accesibles. Vincula el error al campo con `aria-describedby`, marca `aria-invalid` y enfoca el primer control inválido visible. Para comentario o motivo requerido respeta el máximo autorizado y muestra caracteres restantes; donde el flujo pida cuatro filas, usa esa altura y desplazamiento vertical. Comprueba teclado, foco visible, regreso al control de origen y anuncios de estado.
- Para actividad y auditoría reutiliza el historial o línea de tiempo existente cuando encaje: resume acción, versión o documento, autor y fecha; ofrece detalle expandible de cambios cuando aporte. Distingue motivo de edición y comentario de referencia, y limita su consulta al rol autorizado.
- Muestra referencia, versión, estado y vigencia una sola vez en la cabecera del documento. Presupuestos: solo la versión aprobada y vigente se exporta o imprime; una copia histórica queda para consulta. Conserva permisos, plantilla Carta (8.5 × 11), paginación de impresión y el mismo documento para vista previa, descarga e impresión. No expongas auditoría sensible ni datos internos en la copia comercial.

## Verificación

Reproduce el recorrido real con el rol y empresa correctos en escritorio y móvil. Comprueba jerarquía, acciones y estados, carga, vacíos, errores y recuperación; verifica teclado, foco, contraste, escalado o zoom, desbordes y coherencia entre tabla y tarjetas. Aplica el cambio mínimo y compara capturas cuando corresponda. Usa datos sintéticos; distingue API o sesión simulada de integración real y declara lo no verificado. No afirmes contraste, fidelidad o accesibilidad medidos sin evidencia.

Referencia de diseño: [frontend-design de Anthropic](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md). Adaptación redactada para el ERP; no requiere instalar la skill externa.
