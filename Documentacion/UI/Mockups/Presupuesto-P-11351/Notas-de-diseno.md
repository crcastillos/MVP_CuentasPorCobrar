# Mockup ejecutivo — Presupuesto P-11351

Propuesta visual sobria y minimalista del presupuesto, tomando como base la información y la estructura del PDF original. El diseño quedó aplicado al generador de la aplicación en `src/infrastructure/pdf/presupuestoPdf.tsx`; la vista previa y las exportaciones usan ese mismo PDF. Los archivos de esta carpeta se conservan como referencia visual.

## Archivos

- [Presupuesto-P-11351-Mockup.pdf](Presupuesto-P-11351-Mockup.pdf): versión tamaño Carta (612 × 792 pt), una página, lista para imprimir o enviar.
- [Presupuesto-P-11351-Mockup.png](Presupuesto-P-11351-Mockup.png): vista digital de la propuesta sobre fondo neutro.
- [Presupuesto-P-11351-Mockup.html](Presupuesto-P-11351-Mockup.html): fuente editable del diseño.
- `assets/`: logo de INNOVASAL tomado del PDF original y fuente Inter para la vista HTML.

## Datos

Se conservaron los datos del PDF:

- Referencia P-11351 y fecha 14/12/2026.
- Cliente CORPORACION NOBLE S.A. de C.V., domicilio, correo electrónico y teléfono.
- Las tres líneas con sus códigos, nombres, comentarios, cantidades, precios unitarios e importes.
- Subtotal $264.43, IVA $34.38 y total $298.81.
- Los dos comentarios generales.

Se cambió únicamente la etiqueta «Total USD» por «Total», manteniendo el importe. No se agregaron datos fiscales del emisor, vigencia ni condiciones que no aparecieran en el PDF original.

## Decisiones de diseño

- **Ejecutivo y minimalista:** la jerarquía se resuelve con escala tipográfica, peso, espacio y reglas finas. No hay tarjetas, fondos de color, iconos decorativos, etiquetas de colores ni barras de gradiente.
- **Monocromático:** el cuerpo del documento usa azul marino y grises; el color de la marca queda en el logo. El acento navy se reserva para la regla de la tabla y la línea anterior al total.
- **Cabecera compacta:** se conserva la composición del original: título, referencia y fecha a la izquierda; logo a la derecha. Se reducen el margen superior, los tamaños de título y logo y la separación con el cuerpo.
- **Cliente compacto:** lista de definición en tres líneas. Correo y teléfono comparten la línea «Contacto» para liberar altura; el correo es un enlace `mailto:` en el PDF.
- **Detalle:** tabla sin rellenos, con reglas horizontales discretas y filas más juntas: 10 px de aire vertical por lado. El código del ítem se muestra en gris y el nombre en azul marino; el comentario queda en una línea secundaria. Las cantidades e importes usan cifras tabulares y alineación derecha.
- **Resumen:** subtotal e IVA en un bloque abierto alineado a la derecha; una línea navy separa el total, que se destaca por tamaño y peso.
- **Comentarios:** texto corrido, sin viñetas ni contenedores, con una línea superior de separación.
- **Pie:** referencia a la izquierda y numeración a la derecha, separados por una línea fina.

## Digital e impresión

- El HTML define `@page` en tamaño Carta. El PDF se genera con esa página, sin cabeceras ni pies del navegador.
- La página es blanca y no contiene bloques oscuros ni fondos extensos, por lo que es adecuada para impresión.
- Los textos, reglas y líneas del PDF son vectoriales; los importes usan cifras tabulares.
- Para impresión se desactiva la sombra de la vista en pantalla y se fuerza la impresión exacta de los acentos.
- En la versión PDF el correo del cliente conserva el enlace `mailto:`.

Técnicamente, el mockup de referencia se generó desde el HTML con Chromium. La implementación de la aplicación usa `@react-pdf/renderer` y conserva el comportamiento de columnas extensas, el aviso de uso y la paginación. En el pie dinámico de página no debe utilizarse `lineHeight` en el `Text` con `render`: React‑PDF omite el texto cuando se combina con esa propiedad.
