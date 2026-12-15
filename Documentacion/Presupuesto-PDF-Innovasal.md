# PDF de Presupuestos Innovasal

La referencia visual es la pantalla «Presupuesto - Innovasal» del proyecto Stitch «Diseño Visual de Presupuesto». Se consultaron su HTML y su captura mediante MCP. [Proyecto Stitch](https://stitch.withgoogle.com/projects/16661976585016275109)

- El generador de Presupuestos produce una hoja Carta de 612 × 792 pt con márgenes laterales de 15 mm. Usa Inter, el logotipo local, el acento `#007078`, la tarjeta de cliente en `#F8FAFC` y divisores en `#E2E8F0`.
- La vista previa muestra el archivo generado por `generarPresupuestoPdf`. Descargar e imprimir consumen ese mismo archivo. El diseño vive en el PDF y se mantiene en los tres recorridos.
- Mantener una fila de detalle junto a su comentario. Para comentarios con muchos saltos de línea, pasar grupos completos a la página siguiente con la indicación de continuación y mostrar los importes una sola vez. Repetir la cabecera de la tabla donde haya detalle y el pie en cada página. Colocar el resumen de totales una vez, al final.
- Conservar el número y la fecha original sin etiqueta, el bloque del cliente y las advertencias de las copias no comerciales. DTE‑01 incluye IVA y DTE‑03 lo desglosa. El agrupamiento de millares es solo visual. Para magnitudes excepcionales se amplían las columnas y el resumen sin truncar la precisión.
- El pie Carta y el estilo de marca están en `src/infrastructure/pdf/shared` para reutilizarlos en documentos nuevos. Las cuatro variantes WOFF son instancias de la fuente latina de `@fontsource-variable/inter` ya presente en el proyecto. Usan los dígitos tabulares de Inter y conservan la licencia adyacente.
