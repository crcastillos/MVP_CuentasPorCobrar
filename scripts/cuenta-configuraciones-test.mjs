import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'

export async function crearCuentaConfiguraciones(crearUsuario) {
  const db = new URL(process.env.COBROS_TEST_DATABASE_URL)
  assert.equal(db.hostname, '127.0.0.1')
  assert.ok(['/cobros_acceptance', '/cobros_acceptance_empresas'].includes(db.pathname))
  const credenciales = { email: `config-${randomUUID()}@example.test`, password: `Local-${randomUUID()}-8!` }
  const { id } = await crearUsuario({ ...credenciales, role: 'Usuario' })
  assert.match(id, /^[\da-f-]{36}$/i)
  execFileSync(process.env.COBROS_TEST_PSQL, [db.href, '-X', '-v', 'ON_ERROR_STOP=1', '-q', '-f', '-'], {
    input: `UPDATE "AspNetUsers" SET administracion_empresas_innovasal = TRUE WHERE id = '${id}';`,
  })
  return credenciales
}
