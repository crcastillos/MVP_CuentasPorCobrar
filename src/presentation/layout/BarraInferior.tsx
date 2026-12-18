import { Home } from 'lucide-react'
import { Button } from '@/presentation/shadcn/ui/button'
import type { AccesoCuenta } from '../../infrastructure/http/empresas'
import { seccionesNavegacion, type Destino, type Vista } from './navegacion'
import './BarraInferior.css'

/** Nombres que caben bajo un icono; el nombre accesible sigue siendo el completo. */
const cortos: Record<string, string> = { cobros: 'Cobrar' }

/**
 * Atajos a los módulos de operación en celular y tableta. Las vistas de cada módulo y la
 * administración siguen en el panel lateral.
 */
export function BarraInferior({ acceso, vista, onNavigate }: {
  acceso: AccesoCuenta
  vista: Vista
  onNavigate: (destino: Destino) => void
}) {
  const modulos = seccionesNavegacion(acceso).find(seccion => seccion.id === 'operacion')?.items ?? []
  if (modulos.length === 0) return null
  const entradas = [
    { id: 'inicio', titulo: 'Inicio', corto: 'Inicio', Icono: Home, destino: { vista: 'inicio' } as Destino, activa: vista === 'inicio', modulo: undefined },
    ...modulos.map(item => ({
      id: item.id, titulo: item.titulo, corto: cortos[item.modulo] ?? item.titulo, Icono: item.Icono, destino: item.destino,
      activa: item.modulo === vista || Boolean(item.hijos?.some(hijo => hijo.destino.vista === vista)),
      modulo: item.modulo as string | undefined,
    })),
  ]

  return (
    <nav aria-label="Accesos inferiores" className="barra-inferior lg:hidden">
      <ul>
        {entradas.map(({ id, titulo, corto, Icono, destino, activa, modulo }) => (
          <li key={id}>
            <Button unstyled type="button" data-nav-modulo={modulo} aria-label={titulo} aria-current={activa ? 'page' : undefined}
              onClick={() => { onNavigate(destino); window.scrollTo(0, 0) }}>
              <span aria-hidden="true"><Icono /></span>
              {corto}
            </Button>
          </li>
        ))}
      </ul>
    </nav>
  )
}
