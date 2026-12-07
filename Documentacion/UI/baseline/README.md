# Baseline de UI (lote L0)

Herramienta de medición para el plan de mejora de UI/UX. **No es una prueba con
aserciones**: captura pantallas y métricas para poder comparar antes/después de
cada lote y detectar desviaciones de espacio, densidad y contraste.

No modifica `src/` ni el comportamiento de la aplicación. Solo inicia sesión en
el entorno local de aceptación, siembra datos de ejemplo por la API pública,
recorre la SPA y guarda capturas y métricas.

## Cómo se ejecuta

```powershell
./scripts/check-cobros-local.ps1 -Baseline
```

El harness levanta PostgreSQL aislado, migra, inicia la API y Vite, y ejecuta
`scripts/check-ui-baseline.mjs` en lugar de las pruebas de aceptación. A
diferencia de la aceptación, el modo `-Baseline` no carga el DTE histórico:
aplica el esquema completo y arranca la API una sola vez.

Requisitos: PostgreSQL 17 en `C:/Program Files/PostgreSQL/17/bin` (o
`-PostgreSqlBin`) y Chromium/Edge en la ruta por defecto (o `-Chromium`).

Para medir contra un entorno ya levantado, define las variables y ejecuta el
script directamente:

```powershell
$env:COBROS_TEST_FRONTEND_URL = 'http://127.0.0.1:5173'
$env:COBROS_TEST_BASE_URL = 'http://127.0.0.1:5000'
$env:COBROS_TEST_EMAIL = 'admin@example.test'
$env:COBROS_TEST_PASSWORD = '...'
$env:COBROS_TEST_CHROMIUM = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
npm run ui:baseline
```

Opcional: `UI_BASELINE_OUT` cambia la carpeta de salida.

## Salida

Cada ejecución crea `Documentacion/UI/baseline/<fecha-hora>/` con:

- PNG por pantalla y tamaño (`escritorio-01-login.png`, …).
- `resumen.json` con el entorno, la semilla, las rutas de las capturas, las
  métricas por captura y los avisos.

Los artefactos están ignorados por Git (`.gitignore`); se conserva este archivo.
El resumen de cada lote debe citarse en el reporte de desviaciones.

## Qué mide

| Métrica | Definición | Para qué sirve |
|---|---|---|
| `enfocablesEnPantalla` | Controles enfocables y visibles dentro del viewport | Carga cognitiva de la vista inicial |
| `enfocablesTotales` | Controles enfocables de la página | Densidad total de la pantalla |
| `altoDocumento` / `saltosDeLinea` | Altura del documento y viewports necesarios | Uso del espacio y scroll |
| `primerResultadoTop` | `top` de la primera fila de resultados (`main ul li`) | Cuánto tarda en aparecer contenido útil |
| `scrollsAnidados` | Contenedores con scroll propio fuera de diálogos | Detecta la trampa de scroll de la lista |
| `altoDialogo` / `excesoScrollModal` | Alto del diálogo visible y exceso de scroll de su contenido | Mide flujos largos dentro de modales |
| `desbordeHorizontal` | `scrollWidth > innerWidth` | Roturas responsive |
| `fallosContraste` / `textosBajoContraste` | Pares de color/fondo únicos bajo WCAG 1.4.3 y textos afectados | Accesibilidad de color |
| `controlesSinNombre` | Controles visibles sin nombre accesible (ni etiqueta, ni aria-label, ni aria-labelledby, ni title) | Detecta campos que un lector de pantalla no puede anunciar |
| `iconosBajoContraste` | Controles sin texto cuyo color de icono no alcanza 3:1 sobre su fondo | Contraste no textual (WCAG 1.4.11) |
| `peoresContrastes` | Los 12 peores pares, con ejemplo de texto | Priorización de tokens |

Tamaños: escritorio 1360×900, tablet 1024×768, móvil 390×844 (con `isMobile`) y
compacto 320×640 para comprobar el reflujo sin desbordes. Zona horaria de la
sesión: `America/El_Salvador`.

## Comparación y contenido

- `npm run baseline:compare -- <referencia> <nueva>` compara los PNG por hash
  (sin dependencias) y sale con 1 si hay diferencias.
- `npm run copy:check` recorre los textos visibles y avisa de términos
  prohibidos por la guía de contenido; con `-- --strict` falla si hay hallazgos.

## Verificación de teclado y foco

`resumen.json` incluye `verificaciones`: con flecha abajo en el menú de cuenta
el foco debe ir a «Mi perfil»; Escape debe cerrar el menú y devolver el foco al
disparador; el diálogo «Mi perfil» debe recibir el foco al abrir y devolverlo al
cerrar. Se comprueba en los tres tamaños.

## Datos de ejemplo

- Marcador de cliente: `Línea base UI`.
- Se crean tres DTE tipo 03 (contado, crédito y crédito corto) con fecha del día
  en `America/El_Salvador`.
- Al inicio de cada ejecución se eliminan los documentos del marcador de la
  ejecución anterior, para que el listado filtrado sea reproducible.
- Los DTE se envían con la condición de pago ya asignada; el baseline no
  registra cobros, retenciones ni notas.

## Límites conocidos

- No reemplaza `scripts/check-cobros-api.mjs`; la aceptación funcional se sigue
  ejecutando sin `-Baseline`.
- El contraste se estima con el fondo opaco más cercano; se omiten fondos con
  imagen o degradado y las zonas con `inert`, `aria-hidden` o invisibles.
- La generación del PDF es asíncrona: si no termina dentro del tiempo de espera,
  la captura puede mostrar el estado de carga y se registra un aviso.
- No mide lector de pantalla ni navegación por teclado; eso se revisa a mano en
  cada lote (véase `Documentacion/UI/Mejora-UI-UX.md` y el plan aprobado).

## Estado del arnés

La ruta de aceptación (`-Baseline` omitido) quedó desalineada con las migraciones
del 3/12/2026: la etapa «esquema anterior» inicia la API actual contra una base
sin las tablas `CAT012` y el seeder de catálogos falla. El modo `-Baseline` no
usa esa etapa y por eso aplica el esquema completo de una vez. La corrección de
la ruta de aceptación queda fuera de L0 y se tratará en un lote aparte.

## Relación con el plan

El baseline de escritorio, tablet y móvil se toma antes de L1 y se repite al
final de cada lote que cambie presentación. Los criterios de aceptación usan
estas cifras como referencia (por ejemplo, reducir los enfocables en pantalla de
DTE Registrados en ≥25 % respecto de esta línea base).
