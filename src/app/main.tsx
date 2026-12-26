import { Component, StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '../presentation/styles/index.css'
import App from './App'
import { AuthProvider } from '../presentation/auth/AuthContext'
import { Avisos } from '../presentation/ui/Avisos'
import { ErrorState } from '../presentation/ui/States'

class ErrorDeAplicacion extends Component<{ children: ReactNode }, { fallo: boolean }> {
  state = { fallo: false }

  static getDerivedStateFromError() {
    return { fallo: true }
  }

  render() {
    if (!this.state.fallo) return this.props.children

    return (
      <main className="app-backdrop grid min-h-screen place-items-center p-4">
        <ErrorState message="No pudimos cargar INNOVASAL Finanzas."
          retryLabel="Recargar página" onRetry={() => window.location.reload()} />
      </main>
    )
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorDeAplicacion>
      <AuthProvider>
        <App />
        <Avisos />
      </AuthProvider>
    </ErrorDeAplicacion>
  </StrictMode>,
)
