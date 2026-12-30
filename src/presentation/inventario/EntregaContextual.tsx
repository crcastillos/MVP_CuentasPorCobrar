import { useState } from 'react'
import { Button } from '../ui/Button'
import { FormDialog } from '../ui/FormDialog'
import { DetalleDespacho } from './DespachosPanel'

/** Consulta la entrega vinculada y conserva el registro de origen al cerrar. */
export function EntregaContextual({ ventaId }: { ventaId: number }) {
  const [abierta, setAbierta] = useState(false)
  return <>
    <Button variant="secondary" onClick={() => setAbierta(true)}>Ver entrega</Button>
    {abierta && <FormDialog open title="Entrega vinculada" size="xl" onClose={() => setAbierta(false)}
      footer={<Button variant="secondary" onClick={() => setAbierta(false)}>Volver al registro</Button>}>
      <DetalleDespacho id={ventaId} soloConsulta volver={() => setAbierta(false)} />
    </FormDialog>}
  </>
}
