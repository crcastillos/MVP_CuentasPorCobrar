// Genera Backend/seed/catalogs.json a partir del catálogo oficial del MH (v1.1).
// Uso: node Backend/scripts/import-catalogos-oficiales.mjs "C:\ruta\Catalogos_Facturacion_Electronica_v1.1.md"
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const mdPath = process.argv[2];
if (!mdPath) {
  console.error('Uso: node import-catalogos-oficiales.mjs <archivo.md>');
  process.exit(1);
}

const text = readFileSync(mdPath, 'utf8');

// ---- 1. Separar secciones "## CAT-0XX Nombre" ----
const sections = {};
const sectionRe = /^## (CAT-\d{3})\s+.+$/gm;
const matches = [...text.matchAll(sectionRe)];
for (let i = 0; i < matches.length; i++) {
  const key = matches[i][1];
  const start = matches[i].index + matches[i][0].length;
  const end = i + 1 < matches.length ? matches[i + 1].index : text.length;
  sections[key] = text.slice(start, end);
}

// ---- 2. Extraer filas "| código | valor |" de una sección ----
function parseRows(section) {
  const rows = [];
  for (const line of section.split('\n')) {
    const m = /^\|\s*([^|]*?)\s*\|\s*([^|]*?)\s*\|/.exec(line);
    if (!m) continue;
    const code = m[1].trim();
    const name = m[2].trim();
    if (!name) continue;                        // líneas vacías
    if (/^-+$/.test(code)) continue;            // separador |---|---|
    if (/c[oó]digo/i.test(code)) continue;      // cabecera | Código | Valores |
    if (!code) continue;                        // filas de agrupación (CAT-019)
    rows.push({ codigo: code, nombre: name });
  }
  return rows;
}

// ---- 3. Asignar departamento a catálogos territoriales (CAT-008/CAT-013) ----
// El .md no trae columna de departamento; los grupos van en el orden de CAT-012.
const DEPARTAMENTOS = ['00', '01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12', '13', '14'];
const GROUP_SIZES = {
  municipios: { '00': 1, '01': 3, '02': 4, '03': 4, '04': 3, '05': 6, '06': 5, '07': 2, '08': 3, '09': 2, '10': 2, '11': 3, '12': 3, '13': 2, '14': 2 },
  distritos:  { '00': 1, '01': 12, '02': 13, '03': 16, '04': 33, '05': 22, '06': 19, '07': 16, '08': 22, '09': 9, '10': 13, '11': 23, '12': 20, '13': 26, '14': 18 },
};

function attachDepartment(rows, kind) {
  const sizes = GROUP_SIZES[kind];
  const out = [];
  let i = 0;
  for (const dep of DEPARTAMENTOS) {
    const n = sizes[dep] ?? 0;
    for (let k = 0; k < n && i < rows.length; k++) {
      out.push({ codigo: rows[i].codigo, nombre: rows[i].nombre, departamento: dep });
      i++;
    }
  }
  while (i < rows.length) { out.push({ codigo: rows[i].codigo, nombre: rows[i].nombre, departamento: '' }); i++; }
  return out;
}

function dedupe(rows) {
  const seen = new Set();
  return rows.filter((r) => (seen.has(r.codigo) ? false : (seen.add(r.codigo), true)));
}

// ---- 4. Mapeo CAT → clave del seed (camelCase, coincide con CatalogSeeder) ----
function requireSection(cat) {
  const s = sections[cat];
  if (!s) { console.error(`[error] no se encontró ${cat}`); process.exit(1); }
  return s;
}

const result = {};
result.departamentos = parseRows(requireSection('CAT-012'));
result.municipios = attachDepartment(parseRows(requireSection('CAT-013')), 'municipios');
result.distritos = attachDepartment(parseRows(requireSection('CAT-008')), 'distritos');
result.unidadesMedida = parseRows(requireSection('CAT-014'));
result.tiposItem = parseRows(requireSection('CAT-011'));
result.condicionesOperacion = parseRows(requireSection('CAT-016'));
result.tiposDocumento = parseRows(requireSection('CAT-002'));
result.tributos = dedupe(parseRows(requireSection('CAT-015')));
result.tiposDocumentoIdentificacion = parseRows(requireSection('CAT-022'));
result.tiposEstablecimiento = parseRows(requireSection('CAT-009'));
result.formasPago = parseRows(requireSection('CAT-017'));
result.actividadesEconomicas = parseRows(requireSection('CAT-019'));

// ---- 5. Escribir ----
const outDir = resolve(__dirname, '../seed');
mkdirSync(outDir, { recursive: true });
const out = join(outDir, 'catalogs.json');
writeFileSync(out, JSON.stringify(result, null, 2) + '\n');

for (const [k, v] of Object.entries(result)) {
  console.log(`  ${k}: ${v.length}`);
}
console.log(`[ok] ${out}`);
