import { Card } from '../ui/Card'

export function ResumenPresupuesto({ conIva, subtotal, iva, total }: {
  conIva: boolean; subtotal: string; iva: string; total: string
}) {
  return <Card className="space-y-3 p-4">
    <h2 className="font-semibold">Resumen de importes</h2>
    <dl className="ml-auto w-full space-y-2 text-sm sm:max-w-md">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <dt>Subtotal {conIva ? 'con IVA incluido' : 'sin IVA'}</dt>
        <dd className="font-medium tabular-nums">{subtotal}</dd>
      </div>
      {!conIva && <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <dt>IVA</dt><dd className="font-medium tabular-nums">{iva}</dd>
      </div>}
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 border-t border-line pt-3 text-lg font-semibold text-navy">
        <dt>Total</dt><dd className="tabular-nums">{total}</dd>
      </div>
    </dl>
  </Card>
}
