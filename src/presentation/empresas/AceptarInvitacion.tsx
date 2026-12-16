import { useCallback, useEffect, useState } from 'react'
import { revisarInvitacion } from '../../infrastructure/http/empresas'
import { mensajeError, useLecturaFinanciera } from '../receivables/finanzasUi'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { ErrorState, LoadingState } from '../ui/States'

export function AceptarInvitacion() {
  const [token] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('token'))
  const [aceptada, setAceptada] = useState(false)
  const [aceptando, setAceptando] = useState(false)
  const [error, setError] = useState('')
  const leer = useCallback((signal: AbortSignal) => revisarInvitacion('consultar', token!, signal), [token])
  const consulta = useLecturaFinanciera(token ? leer : null)

  useEffect(() => {
    if (window.location.hash) window.history.replaceState(null, '', window.location.pathname)
  }, [])

  async function aceptar() {
    if (!token || aceptando) return
    setAceptando(true)
    setError('')
    try {
      await revisarInvitacion('aceptar', token)
      setAceptada(true)
    } catch (causa) {
      setError(mensajeError(causa))
    } finally {
      setAceptando(false)
    }
  }

  return (
    <main className="app-backdrop flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-md space-y-4 p-6">
        <h1 className="text-lg font-semibold text-navy">Invitación de administrador</h1>
        {aceptada ? <>
          <p role="status" className="text-sm text-ink">
            Para iniciar sesión, solicita un código para {consulta.data?.email}.
          </p>
          <a href="/login" className="text-sm font-semibold text-link underline">Ir a iniciar sesión</a>
        </> : !token || consulta.error
          ? <ErrorState message={consulta.error ?? 'Abre el enlace de la invitación desde tu correo.'} />
          : consulta.data ? <>
            <p className="break-words text-sm text-ink">
              <strong>{consulta.data.email}</strong> administrará <strong>{consulta.data.empresa}</strong>.
            </p>
            {error && <ErrorState message={error} />}
            <Button onClick={() => void aceptar()} disabled={aceptando}>
              {aceptando ? 'Aceptando…' : 'Aceptar invitación'}
            </Button>
          </> : <LoadingState label="Revisando invitación…" />}
      </Card>
    </main>
  )
}
