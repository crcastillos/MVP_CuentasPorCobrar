# Jerarquía y semántica de las acciones

Detalle de la skill [skill-frontend-design-innovasal](../SKILL.md). Define el rol de cada botón, tarjeta y color de acción. Los componentes son los de [sistema-y-componentes.md](sistema-y-componentes.md): `Button` de `src/presentation/ui` (variantes sobre shadcn) e `IconButton`. No añade funciones ni cambia reglas de negocio.

## Roles de acción

| Rol | Variante de `Button` | Cuándo | Ejemplos del ERP |
| --- | --- | --- | --- |
| **Primaria** | `primary` | La acción que avanza la tarea. Una por zona de decisión (pantalla, diálogo o tarjeta). | Registrar cobro, Guardar, Facturar, «Leer DTE» (acceso rápido principal) |
| **Principal de fila** | `info` (tinte) | La acción que abre un registro en un listado. Se lee antes que la barra de herramientas, sin competir con una primaria. | «Ver detalle» |
| **Secundaria** | `secondary` (borde) | Acciones de apoyo que deben verse como botón. | Actualizar lista, Limpiar filtros, Ver pendientes de asignación, Volver a resultados |
| **Terciaria** | `ghost` o `IconButton` | Acciones frecuentes que no deben pesar. En filas, solo ícono con `aria-label`. | Copiar identificador, cerrar un panel |
| **Destructiva** | `danger` (suave) | Eliminar o anular, separada de las demás. `dangerSolid` solo dentro del diálogo que confirma y nombra el objeto. | Eliminar DTE |
| **Recuperación** | `primary` | Cuando es la única acción posible de un estado de error. | «Reintentar» |

## Reglas

1. **Una primaria por zona.** Si hay dos candidatas, una pasa a secundaria. Una pantalla de consulta puede no tener primaria; no la inventes.
2. **El orden visual sigue al orden de tarea:** primaria a la derecha del grupo en escritorio y a todo el ancho en móvil; la destructiva, separada y nunca al lado de la primaria.
3. **Estado y filtro no son acciones.** Un estado se muestra con insignia (texto e ícono); un filtro, con `Toggle` o chip. No uses un botón de acción para mostrar un estado.
4. **Navegar entre módulos no es ejecutar.** Las tarjetas de módulo y sus accesos internos son navegación: toman el tono del módulo (`--acento`, `--acento-fondo`), no el de un botón secundario genérico.
5. **El color tiene significado y nunca va solo.** Verde: al día o cobrado. Ámbar: atención. Rojo: vencido o destructivo. Azul: información. El acento de módulo identifica el módulo y no expresa estado. Todo estado lleva texto o ícono (WCAG 2.2 1.4.1).
6. **Un mismo verbo, una misma variante** en todo el ERP: «Limpiar filtros» o «Actualizar lista» no cambian de estilo entre pantallas.
7. **Objetivos y contraste:** objetivo mínimo 24×24 px (WCAG 2.2 2.5.8) y 44 px en tarjetas táctiles de móvil. Texto normal con contraste ≥ 4.5:1 en reposo, hover y foco (1.4.3); íconos e indicadores ≥ 3:1 (1.4.11).
8. **Nombre accesible igual al visible.** Si un botón solo muestra un ícono, su `aria-label` dice el verbo y el objeto («Eliminar DTE-03-…»).
9. **Una intención, una etiqueta.** No repitas el mismo destino como acceso rápido, tarjeta y botón en la misma pantalla.

## Color por verbo (microcopy)

El rol sale del verbo de la etiqueta, no del gusto de quien maquete.

| Verbo o intención | Rol |
| --- | --- |
| Registrar, Guardar, Crear, Aplicar, Confirmar, Reintentar | Primaria |
| Ver detalle, Abrir | Principal de fila (`info`) |
| Actualizar, Filtrar, Limpiar, Volver, Cerrar, Modificar, Editar, Gestionar, Ver representación | Secundaria, contorno **neutro** |
| Copiar, Imprimir, Descargar (solo ícono) | Terciaria |
| Eliminar, Anular, Retirar, Desactivar | Destructiva (`danger`); su inverso, «Reactivar», es secundaria |

**El azul o el color del módulo es de la primaria, de «principal de fila» y de la selección.** El hover del secundario también es neutro (`modulos.css`), no del color del módulo. Una hoja de estilos de módulo (por ejemplo `cobrosColores.css`) no debe pintar los botones secundarios con el color del módulo: eso los hace parecer primarios y borra la jerarquía. Al revisar, mira también los CSS de módulo que sobrescriben `[data-slot='button']`, no solo los componentes.

## Filtros y descargas en reportes

- Los filtros de un reporte que se ejecuta al abrirse van **plegados** con su resumen; si el reporte exige elegir algo primero (por ejemplo, una venta), van **abiertos**. En ambos casos el botón «Consultar» es el único primario del formulario y «Limpiar filtros» es secundaria.
- Las descargas (Excel, PDF, Imprimir) son todas secundarias; ninguna es primaria.
- El `h1` de un reporte tiene el mismo tamaño que el de la portada, y los títulos de resultado son `h2`, sin saltar a `h3`.
- En tarjetas de una misma fila, el ícono y el texto se alinean arriba (`alignStart`) para que los títulos queden a la misma altura.

## Revisión rápida

Cuenta antes de entregar: botones `primary` por zona (máximo 1), botones secundarios con color de módulo (0), variantes distintas entre verbos iguales (0), estados que dependen solo del color (0), accesos repetidos hacia el mismo destino (0). Anota el resultado en la entrega.
