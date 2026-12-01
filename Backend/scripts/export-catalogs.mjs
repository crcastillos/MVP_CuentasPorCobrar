// Extrae los 11 catálogos de `src/infrastructure/catalogs/index.ts` y genera `Backend/seed/catalogs.json`.
// Uso: node Backend/scripts/export-catalogs.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const src = resolve(__dirname, '../../src/infrastructure/catalogs/index.ts');
const outDir = resolve(__dirname, '../seed');

const NAMES = [
  'departamentos',
  'municipios',
  'distritos',
  'unidadesMedida',
  'tiposItem',
  'condicionesOperacion',
  'tiposDocumento',
  'tributos',
  'tiposDocumentoIdentificacion',
  'tiposEstablecimiento',
  'formasPago',
];

const text = readFileSync(src, 'utf8');
const result = {};

for (const name of NAMES) {
  const re = new RegExp(`export const ${name}[^=]*=\\s*(\\[[\\s\\S]*?\\n\\]);`);
  const match = re.exec(text);
  if (!match) {
    console.error(`[error] no se encontró el catálogo: ${name}`);
    process.exit(1);
  }
  // Elimina comas finales (JSON no las admite) antes de parsear.
  const cleaned = match[1].replace(/,\s*([\]}])/g, '$1');
  result[name] = JSON.parse(cleaned);
}

mkdirSync(outDir, { recursive: true });
const out = join(outDir, 'catalogs.json');
writeFileSync(out, JSON.stringify(result, null, 2) + '\n');
console.log(`[ok] ${out} (${NAMES.length} catálogos)`);
