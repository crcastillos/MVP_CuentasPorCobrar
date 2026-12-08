import { readdir, readFile } from 'node:fs/promises'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * Revisa términos prohibidos por la guía de contenido en los textos visibles.
 * Uso: node scripts/check-copy.mjs [--strict]
 * Sin --strict informa y sale con 0; con --strict sale con 1 si hay hallazgos.
 */

const raiz = fileURLToPath(new URL('..', import.meta.url))
const estricto = process.argv.includes('--strict')

const prohibidos = [
  'No fue posible',
  'se procederá',
  'a fin de',
  'el mismo',
  'sin asignar',
  'Pendientes de asignación',
  'd de mora',
  'etapa posterior',
  'archivo(s)',
  'documento(s)',
]

const archivos = []
async function recorrer(directorio) {
  for (const entrada of await readdir(directorio, { withFileTypes: true })) {
    const ruta = join(directorio, entrada.name)
    if (entrada.isDirectory()) await recorrer(ruta)
    else if (entrada.name.endsWith('.tsx')) archivos.push(ruta)
  }
}
await recorrer(join(raiz, 'src', 'presentation'))

const hallazgos = []
for (const archivo of archivos) {
  const lineas = (await readFile(archivo, 'utf8')).split(/\r?\n/)
  lineas.forEach((linea, indice) => {
    for (const termino of prohibidos) {
      if (linea.includes(termino)) {
        hallazgos.push({
          archivo: relative(raiz, archivo),
          linea: indice + 1,
          termino,
          texto: linea.trim().slice(0, 140),
        })
      }
    }
  })
}

if (!hallazgos.length) {
  console.log('Sin términos prohibidos.')
  process.exit(0)
}

console.log(`Hallazgos: ${hallazgos.length}`)
for (const hallazgo of hallazgos) {
  console.log(`${hallazgo.archivo}:${hallazgo.linea}  «${hallazgo.termino}»  ${hallazgo.texto}`)
}
process.exit(estricto ? 1 : 0)
