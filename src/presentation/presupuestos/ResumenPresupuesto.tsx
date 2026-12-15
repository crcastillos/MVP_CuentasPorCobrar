export function ResumenPresupuesto({ conIva, subtotal, iva, total, variante = 'panel', className = '' }: {
  conIva: boolean; subtotal: string; iva: string; total: string
  variante?: 'panel' | 'inline'
  className?: string
}) {
  const contenido = <dl className="ml-auto w-full space-y-3 text-sm">
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
      <dt className="text-slate">Subtotal {conIva ? 'con IVA incluido' : 'sin IVA'}</dt>
      <dd className="font-medium tabular-nums text-ink">{subtotal}</dd>
    </div>
    {!conIva && <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
      <dt className="text-slate">IVA (13%)</dt>
      <dd className="font-medium tabular-nums text-ink">{iva}</dd>
    </div>}
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-line-strong pt-3">
      <dt className="text-base font-semibold text-navy">Total</dt>
      <dd className="text-lg font-bold tabular-nums text-navy">{total}</dd>
    </div>
  </dl>

  if (variante === 'inline') return <div className={className}>{contenido}</div>

  return <section className={`rounded-2xl border border-line bg-surface-soft p-5 ${className}`}>
    <h2 className="mb-4 text-base font-semibold text-navy">Resumen financiero</h2>
    {contenido}
  </section>
}
