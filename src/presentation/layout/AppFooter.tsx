import { ShieldIcon } from '../ui/Icons'

export function AppFooter() {
  return (
    <footer className="mt-auto border-t border-line bg-white/70">
      <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between gap-3 px-4 py-4 text-[11px] text-slate sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-navy text-white">
            <ShieldIcon className="h-3.5 w-3.5" />
          </span>
          <span className="font-display text-[12px] font-semibold whitespace-nowrap text-navy">INNOVASAL Finanzas</span>
          <span className="hidden text-slate-soft sm:inline">·</span>
          <span className="hidden truncate sm:inline">Representación gráfica de documentos tributarios electrónicos</span>
        </div>
        <div className="flex shrink-0 items-center gap-2.5 text-[10.5px] text-slate-soft sm:text-[11px]">
          <span className="whitespace-nowrap">El Salvador</span>
          <span className="h-1 w-1 rounded-full bg-slate-soft/60" />
          <span className="font-mono">v1.0</span>
        </div>
      </div>
    </footer>
  )
}
