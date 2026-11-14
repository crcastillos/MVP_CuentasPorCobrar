# Fase 04 · 04 — Alineación con catálogos oficiales del MH (v1.1)

Fuente: `Catalogos_Facturacion_Electronica_v1.1.md` (descargado de Hacienda, 33 catálogos CAT-001…CAT-033).

## 1. Mapeo CAT ↔ tabla del seed

| Catálogo oficial | CAT | Tabla (seed) | Estructura | Cambio vs. datos actuales |
|---|---|---|---|---|
| Tipo de Documento / Evento | CAT-002 | `tiposDocumento` | codigo, nombre | **+17, +18** (eventos) |
| Distrito | CAT-008 | `distritos` | codigo, nombre, **departamento** | **Nuevo** (262 distritos = antiguos municipios) |
| Tipo de establecimiento | CAT-009 | `tiposEstablecimiento` | codigo, nombre | sin cambios |
| Tipo de ítem | CAT-011 | `tiposItem` | codigo, nombre | sin cambios |
| Departamento | CAT-012 | `departamentos` | codigo, nombre | sin cambios |
| Municipio | CAT-013 | `municipios` | codigo, nombre, **departamento** | **Nuevo** (44 municipios) |
| Unidad de Medida | CAT-014 | `unidadesMedida` | codigo, nombre | sin cambios |
| Tributos | CAT-015 | `tributos` | codigo, nombre | **Ampliado** (3 bloques) |
| Condición de la Operación | CAT-016 | `condicionesOperacion` | codigo, nombre | sin cambios |
| Forma de Pago | CAT-017 | `formasPago` | codigo, nombre | sin cambios |
| Actividad Económica | CAT-019 | `actividadesEconomicas` | codigo, nombre | **Nuevo** (CIUU) |
| Tipo de documento de identificación | CAT-022 | `tiposDocumentoIdentificacion` | codigo, nombre | sin cambios |

## 2. Hallazgos estructurales importantes

### 2.1 Reorganización territorial (municipio ↔ distrito)

La reforma territorial de El Salvador cambió el significado de los códigos:

- **CAT-013 Municipio (nuevo):** 44 municipios consolidados (p. ej. `AHUACHAPAN NORTE`, `SAN SALVADOR CENTRO`). Códigos con alcance **por departamento** (p. ej. `14` = AHUACHAPAN CENTRO y también SANTA ANA NORTE).
- **CAT-008 Distrito (nuevo):** 262 distritos, que corresponden a los **antiguos municipios** (p. ej. `ANTGO CUSCATLÁN`). Códigos con alcance **por departamento**.

Por tanto:
- `municipios` de la app (262 filas antiguas) **ya no son los municipios**: ahora son los **distritos** (CAT-008).
- El catálogo `distritos` de la app (antiguos cantones) queda obsoleto.
- El seed nuevo carga `municipios` ← CAT-013 (44) y `distritos` ← CAT-008 (262).

La lógica de resolución (`dteLabels.nombreMunicipio`/`nombreDistrito` por `(departamento, codigo)`) **no cambia**: solo cambian los datos.

### 2.2 Tributos (CAT-015)

Ahora incluye tres bloques (resumen, cuerpo, ad-valorem). Se cargan **todos los códigos** en una sola tabla `tributos`, deduplicando por código (algunos como `D4`/`D5` se repiten entre bloques).

### 2.3 Tipos de documento (CAT-002)

Añade `17` (Evento de Operaciones Especiales) y `18` (Evento de Retorno). Se actualizó `TIPO_DTE_LABELS` en la SPA para nombrarlos (aunque no tienen plantilla de PDF).

### 2.4 Actividades económicas (CAT-019)

Ahora disponible (códigos CIUU). Se añadió su siembra en `CatalogSeeder`.

## 3. Limitación del archivo `.md`

El `.md` **no incluye la columna de departamento** en CAT-008 y CAT-013 (solo `Código | Valores`). El departamento se infiere por el **orden de los grupos** (que sigue el orden de CAT-012). El parser `import-catalogos-oficiales.mjs` tiene esos tamaños de grupo **codificados** y verificados (municipios: 45 filas; distritos: 263 filas).

## 4. Regenerar el seed

```powershell
node Backend/scripts/import-catalogos-oficiales.mjs "C:\Users\carlo\Downloads\Catalogos_Facturacion_Electronica_v1.1.md"
```

Esto sobrescribe `Backend/seed/catalogs.json`. Luego, al arrancar, `CatalogSeeder` siembra las tablas vacías con esos datos.

> Si alguna tabla ya tiene datos (por un seed previo), no se vuelve a sembrar: para recargar hay que vaciarla o usar `POST /api/catalogos/importar`.
