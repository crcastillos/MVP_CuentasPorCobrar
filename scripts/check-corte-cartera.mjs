import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

export async function verificarCorteCartera({ solicitar, sql, psql, crearCuenta, credenciales, iniciarSesion,
  iniciarUI, acceso, tokenInterno, operador, salida, tokenSaliente, segunda, tokenSegunda, navegador, base }) {
  const ingreso = credenciales('traslado-entrante')
  const entrante = await crearCuenta(ingreso, 'Admin', false)
  const fuera = credenciales('traslado-ajeno')
  const ajeno = await crearCuenta(fuera, 'Usuario', false)
  const token = await iniciarSesion(ingreso)
  const tokenAjeno = await iniciarSesion(fuera)
  const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/El_Salvador', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
  const leer = async (ruta, sesion = token, estado = 200) => (await solicitar(ruta, { token: sesion, estado })).body
  const escribir = async (ruta, datos, { sesion = token, estado = 200, method = 'POST' } = {}) =>
    (await solicitar(ruta, { token: sesion, datos, estado, method })).body
  const partes = { emisor: { nit: '12345678901201', nombre: 'Emisor sintético del traslado' },
    receptor: { nit: '12345678901202', nrc: '123430', nombre: 'Cliente sintético del traslado' } }
  function documento(tipoDte, total, generacion = randomUUID(), relacionados = null, partesDte = partes) {
    return {
      identificacion: { ambiente: '00', tipoDte, version: 4, numeroControl: `CORTE-${generacion.slice(0, 10)}`,
        codigoGeneracion: generacion, fecEmi: hoy, horEmi: '08:30:00', tipoMoneda: 'USD' },
      ...partesDte, documentoRelacionado: relacionados,
      cuerpoDocumento: [{ numItem: 1, descripcion: 'Servicio sintético', cantidad: 1, precioUni: total,
        ventaGravada: total, numeroDocumento: relacionados?.[0].numeroDocumento }],
      resumen: { totalPagar: total, montoTotalOperacion: total, totalLetras: 'TOTAL SINTÉTICO' },
    }
  }
  const importar = (documento, sesion) => escribir('/api/dte', { documento, condicionPago: 'CONTADO' }, { sesion, estado: 201 })
  const original = documento('03', 100)
  const venta = await importar(original)
  const nota = await importar(documento('05', 15, undefined, [
    { tipoDocumento: '03', tipoGeneracion: 2, numeroDocumento: venta.codigoGeneracion, fechaEmision: hoy },
  ]))
  const rutaVenta = `/api/dte/${venta.id}`
  const rutaNota = `/api/dte/${nota.id}/aplicacion`
  const rutaReporte = `/api/reportes/ventas/${venta.id}`
  const cliente = { nombre: partes.receptor.nombre, tipoDocumento: '36', numeroDocumento: partes.receptor.nit, nrc: partes.receptor.nrc }
  const ficha = await escribir('/api/clientes', { datos: cliente }, { estado: 200 })
  const fichaAjena = await escribir('/api/clientes', { datos: { ...cliente, nombre: 'Otro cliente legado',
    numeroDocumento: '12345678901203', nrc: '123431' } }, { sesion: tokenAjeno })

  const ajena = await importar(documento('03', 300, undefined, null, {
    emisor: { nit: '78901234560001', nombre: 'Emisor ajeno' }, receptor: { nit: '12345678901203', nombre: 'Cliente ajeno' },
  }), tokenAjeno)
  const efectivo = (await leer('/api/catalogos/cobros')).formas.find(x => x.codigo === '01')
  const pago = (importe, revision) => ({ importe, revision, clave: randomUUID(), formaPagoId: efectivo.id,
    fecha: `${hoy}T08:30:45-06:00`, zonaHoraria: 'America/El_Salvador' })
  await escribir(rutaVenta + '/cobros', pago(20, 0))
  await escribir(rutaNota, { revision: 1, clave: randomUUID(), accion: 'aplicar' }, { method: 'PUT' })
  const evidencia = async () => Promise.all([
    leer(rutaVenta + '/json'), leer(rutaVenta + '/cobros'), leer(rutaVenta + '/cobros/resumen'),
    leer(rutaNota), leer(rutaVenta + '/auditoria-financiera'), leer(rutaReporte),
  ])
  const antes = await evidencia()
  assert.equal(antes[2].saldo, 65)
  assert.equal(antes[1].items[0].importe, 20)
  assert.equal(antes[3].estado, 'APLICADA')
  assert.equal((await leer('/api/dte')).total, 2)
  assert.ok((await leer('/api/clientes')).items.some(x => x.id === ficha.id))
  await leer(rutaVenta, tokenSaliente, 403)
  const sqlVars = { empresa_id: salida.id, entrante_id: entrante.id, saliente_id: salida.administradorInicialId, operador_id: operador.id }
  const prevalidar = () => psql('prevalidar-corte-cartera', sqlVars)

  // Un emisor compartido entre dueños debe bloquear el corte sin modificar filas.
  const compartido = sql(`SELECT emisor_id FROM documentos WHERE id = ${ajena.id};`)
  sql(`UPDATE documentos SET emisor_id = (SELECT emisor_id FROM documentos WHERE id = ${venta.id}) WHERE id = ${ajena.id};`)
  assert.match(prevalidar(), /Habilitado f.*Partes f/)
  sql(`UPDATE documentos SET emisor_id = ${compartido} WHERE id = ${ajena.id};`)
  const pre = prevalidar()
  assert.match(pre, /Habilitado t/)
  assert.match(pre, /DTE 2 Clientes 1 Cobros 1 NotasDTE 1 AplicacionesNC 1/)
  const manifiesto = () => prevalidar().match(/Manifiesto ([\da-f]{32})/)[1]
  const aplicar = (confirmar, hash = manifiesto()) => psql('aplicar-corte-cartera', {
    ...sqlVars, manifiesto_esperado: hash, confirmar,
  })
  const revertir = (id, confirmar) => psql('revertir-corte-cartera', { corte_id: id, operador_id: operador.id, confirmar })
  assert.throws(() => aplicar('true', '00000000000000000000000000000000'))
  assert.match(aplicar('false'), /Ensayo revertido/)
  assert.equal((await acceso(token)).legado, true)
  const idCorte = Number(aplicar('true').match(/Corte confirmado (\d+)/)[1])
  const dtoEmpresa = async () => (await leer('/api/administracion-innovasal/empresas', tokenInterno)).find(x => x.id === salida.id)
  const posterior = await acceso(token)
  assert.deepEqual([posterior.empresa.id, posterior.legado, posterior.carteraEmpresa], [salida.id, false, true])
  assert.deepEqual(await evidencia(), antes)
  assert.equal((await leer('/api/dte')).total, 2)
  assert.deepEqual((await leer('/api/clientes')).items.map(x => x.id), [ficha.id])
  assert.equal((await dtoEmpresa()).administradorInicialId, salida.administradorInicialId)
  assert.deepEqual((await dtoEmpresa()).invitacion, salida.invitacion)
  assert.deepEqual((await dtoEmpresa()).administradoresActuales, [ingreso.email])
  assert.deepEqual(await acceso(tokenSaliente), { administracionInnovasal: false, configuraciones: false, legado: false, empresa: null, carteraEmpresa: false })
  await leer('/api/dte', tokenSaliente, 403)
  await leer('/api/clientes', tokenSaliente, 403)
  await leer('/api/admin/smtp', token, 403)
  await leer('/api/users', token, 403)
  await leer('/api/catalogos/maestros/CAT019')
  await leer('/api/catalogos/cobros/administracion', token, 403)
  await escribir('/api/catalogos/maestros/CAT019/encabezado', { titulo: 'Sin permiso', descripcion: 'Prueba' },
    { method: 'PUT', estado: 403 })
  await leer(rutaVenta, tokenAjeno, 404)
  await leer(`/api/dte/${ajena.id}`, token, 404)
  assert.deepEqual((await escribir('/api/dte/existencias', {
    codigosGeneracion: [venta.codigoGeneracion, ajena.codigoGeneracion],
  })).existentes, [venta.codigoGeneracion])
  await escribir(`/api/clientes/${fichaAjena.id}`, { datos: cliente }, { method: 'PUT', estado: 404 })
  await escribir(`/api/clientes/${ficha.id}`, { datos: cliente }, { method: 'PUT', estado: 404, sesion: tokenAjeno })

  const reporte = antes[5]
  const exportar = async (sesion, url) => fetch(base + url, { headers: { Authorization: 'Bearer ' + sesion } })
  const excelVenta = `${rutaReporte}/excel?version=${encodeURIComponent(reporte.version)}`
  const archivo = await exportar(token, excelVenta)
  assert.equal(archivo.status, 200)
  assert.equal(Buffer.from(await archivo.arrayBuffer()).subarray(0, 2).toString(), 'PK')
  assert.equal((await exportar(tokenAjeno, excelVenta)).status, 404)
  for (const ruta of ['ventas/general', 'retenciones', 'cuentas-por-cobrar']) {
    const filtros = `?desde=${hoy}&hasta=${hoy}&ambiente=00`
    const resultado = await leer('/api/reportes/' + ruta + filtros)
    const excel = await exportar(token, '/api/reportes/' + ruta + '/excel' + filtros + '&version=' + encodeURIComponent(resultado.version))
    assert.equal(excel.status, 200)
    await excel.arrayBuffer()
    assert.ok(!JSON.stringify(resultado).includes('Cliente ajeno'))
  }
  assert.match(JSON.stringify(await leer('/api/reportes/ventas/general/clientes?ambiente=00')), /Cliente sintético del traslado/)

  if (navegador) {
    const pagina = await iniciarUI(ingreso)
    await pagina.getByRole('main').getByRole('button', { name: 'Abrir Cuentas por cobrar', exact: true }).click()
    await pagina.getByRole('button', { name: 'DTE Registrados', exact: true }).click()
    await pagina.getByText(venta.numeroControl, { exact: false }).first().waitFor()
    assert.equal(await pagina.getByText(ajena.numeroControl, { exact: false }).count(), 0)
    await pagina.getByRole('navigation', { name: 'Ruta de navegación' }).getByRole('button', { name: 'Inicio', exact: true }).click()
    assert.equal(await pagina.getByRole('main').getByRole('button', { name: 'Abrir Configuraciones', exact: true }).count(), 0)
    await pagina.getByRole('main').getByRole('button', { name: 'Abrir Clientes', exact: true }).click()
    await pagina.getByText(cliente.nombre, { exact: true }).first().waitFor()
    assert.equal(await pagina.getByText('Otro cliente legado', { exact: true }).count(), 0)
    await pagina.close()
  }

  revertir(idCorte, 'true')
  assert.equal((await acceso(token)).legado, true)
  assert.deepEqual(await evidencia(), antes)
  assert.deepEqual((await dtoEmpresa()).administradoresActuales, [salida.invitacion.email])
  const reaplicado = Number(aplicar('true').match(/Corte confirmado (\d+)/)[1])
  sql(`UPDATE empresas SET cartera_habilitada = TRUE WHERE id = ${segunda.id};`)
  await leer(rutaVenta, tokenSegunda, 404)
  const otraCopia = await importar(documento('03', 200, venta.codigoGeneracion, null, {
    emisor: { ...partes.emisor, nombre: 'Emisor sólo de la segunda empresa' },
    receptor: { ...partes.receptor, nombre: 'Cliente sólo de la segunda empresa' },
  }), tokenSegunda)
  const fichaSegunda = await escribir('/api/clientes', { datos: { ...cliente, nombre: 'Ficha segunda' } }, { sesion: tokenSegunda })
  assert.notEqual(fichaSegunda.id, ficha.id)
  assert.notEqual(otraCopia.id, venta.id)
  assert.equal(otraCopia.emisorNombre, 'Emisor sólo de la segunda empresa')
  assert.equal((await leer(rutaVenta)).emisorNombre, partes.emisor.nombre)
  await leer(`/api/dte/${otraCopia.id}`, token, 404)
  await escribir(rutaVenta + '/cobros', pago(5, antes[2].revision))
  assert.equal((await leer(rutaVenta + '/cobros/resumen')).saldo, 60)
  assert.equal((await leer(rutaVenta + '/auditoria-financiera')).items[0].usuarioId, entrante.id)
  assert.throws(() => revertir(reaplicado, 'true'))
  assert.equal((await acceso(token)).empresa.id, salida.id)
  assert.equal((await acceso(tokenAjeno)).legado, true)
  assert.equal((await leer('/api/dte', tokenAjeno)).total, 1)
  assert.equal(typeof ajeno.id, 'string')
  console.log('OK corte histórico: prevalidación, ensayo, rollback, reintento, autoría, cartera y exportaciones aisladas.')
  return { tokenEmpresa: token, tokenAjeno }
}
