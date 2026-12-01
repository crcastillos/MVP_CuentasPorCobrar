import { useState } from 'react'
import { ShieldIcon } from '../ui/Icons'

export function AppHeader({
  email,
  onLogout,
  onProfile,
}: {
  email?: string
  onLogout?: () => void
  onProfile?: () => void
}) {
  const [open, setOpen] = useState(false)

  return (
    <header className="sticky top-0 z-30 border-b border-line/80 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy text-white shadow-[0_10px_24px_-16px_rgba(15,47,99,0.9)]">
            <ShieldIcon className="h-5 w-5" />
          </span>
          <div className="leading-tight">
            <p className="font-display text-[15px] font-semibold tracking-[-0.015em] text-navy">
              INNOVASAL <span className="text-sky">Finanzas</span>
            </p>
            <p className="hidden text-[11px] text-slate sm:block">Gestión de documentos tributarios electrónicos</p>
          </div>
        </div>

        {email ? (
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpen((current) => !current)}
              className="flex items-center gap-2 rounded-lg border border-line px-3 py-1.5 text-[12px] text-navy hover:bg-navy/5"
              aria-haspopup="menu"
              aria-expanded={open}
            >
              <span className="hidden max-w-[240px] truncate text-[11px] text-slate sm:inline">{email}</span>
              <span className="text-[10px] text-slate">▾</span>
            </button>

            {open ? (
              <>
                <button
                  type="button"
                  className="fixed inset-0 z-10 cursor-default"
                  aria-label="Cerrar menú"
                  onClick={() => setOpen(false)}
                />
                <div className="absolute right-0 z-20 mt-1 w-48 rounded-xl border border-line bg-white p-1 shadow-lg">
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false)
                      onProfile?.()
                    }}
                    className="w-full rounded-lg px-3 py-2 text-left text-[12px] text-navy hover:bg-navy/5"
                  >
                    Mi perfil
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false)
                      onLogout?.()
                    }}
                    className="w-full rounded-lg px-3 py-2 text-left text-[12px] text-danger hover:bg-danger-soft"
                  >
                    Salir
                  </button>
                </div>
              </>
            ) : null}
          </div>
        ) : null}
      </div>
    </header>
  )
}
