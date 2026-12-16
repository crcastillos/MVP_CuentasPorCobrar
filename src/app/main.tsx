import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '../presentation/styles/index.css'
import App from './App'
import { AuthProvider } from '../presentation/auth/AuthContext'
import { Avisos } from '../presentation/ui/Avisos'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <App />
      <Avisos />
    </AuthProvider>
  </StrictMode>,
)
