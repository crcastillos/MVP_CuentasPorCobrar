import { createHash } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'

/**
 * Compara dos carpetas de baseline por hash de sus PNG.
 * Uso: node scripts/compare-baseline.mjs <referencia> <nueva> [--allow-changes]
 * Sale con 1 si hay capturas distintas, faltantes o nuevas (salvo --allow-changes).
 */

const [referencia, nueva] = process.argv.slice(2).filter((arg) => !arg.startsWith('--'))
const permitir = process.argv.includes('--allow-changes')

if (!referencia || !nueva) {
  console.error('Uso: node scripts/compare-baseline.mjs <referencia> <nueva> [--allow-changes]')
  process.exit(2)
}

const hash = async (ruta) => createHash('sha256').update(await readFile(ruta)).digest('hex')
const pngs = async (carpeta) => (await readdir(carpeta)).filter((nombre) => nombre.endsWith('.png')).sort()

const [archivosRef, archivosNuevos] = await Promise.all([pngs(referencia), pngs(nueva)])
const nombres = [...new Set([...archivosRef, ...archivosNuevos])].sort()

const iguales = []
const distintas = []
const faltantes = []
const nuevasCapturas = []

for (const nombre of nombres) {
  const enRef = archivosRef.includes(nombre)
  const enNueva = archivosNuevos.includes(nombre)
  if (!enRef) { nuevasCapturas.push(nombre); continue }
  if (!enNueva) { faltantes.push(nombre); continue }
  const [a, b] = await Promise.all([hash(join(referencia, nombre)), hash(join(nueva, nombre))])
  if (a === b) iguales.push(nombre)
  else distintas.push(nombre)
}

console.log(`Referencia: ${referencia}`)
console.log(`Nueva:      ${nueva}`)
console.log(`Iguales: ${iguales.length} · Distintas: ${distintas.length} · Faltantes: ${faltantes.length} · Nuevas: ${nuevasCapturas.length}`)
if (distintas.length) console.log(`Distintas:\n  ${distintas.join('\n  ')}`)
if (faltantes.length) console.log(`Faltantes:\n  ${faltantes.join('\n  ')}`)
if (nuevasCapturas.length) console.log(`Nuevas:\n  ${nuevasCapturas.join('\n  ')}`)

const hayDiferencias = distintas.length + faltantes.length + nuevasCapturas.length > 0
if (hayDiferencias && !permitir) process.exit(1)
