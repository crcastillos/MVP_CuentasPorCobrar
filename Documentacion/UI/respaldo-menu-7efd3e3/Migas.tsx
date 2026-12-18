import { Fragment } from 'react'
import { Home } from 'lucide-react'
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@/presentation/shadcn/ui/breadcrumb'
import type { Destino, Miga } from './navegacion'
import { Button } from '@/presentation/shadcn/ui/button'

/** Migas de pan «Inicio › Módulo › Vista»: reemplazan el botón «Volver». */
export function Migas({ migas, onNavigate }: { migas: Miga[]; onNavigate: (destino: Destino) => void }) {
  if (migas.length === 0) return null
  return (
    <Breadcrumb aria-label="Ruta de navegación" className="mb-1">
      <BreadcrumbList>
        {migas.map((miga, indice) => (
          <Fragment key={miga.titulo}>
            {indice > 0 ? <BreadcrumbSeparator /> : null}
            <BreadcrumbItem>
              {miga.destino ? (
                <BreadcrumbLink asChild>
                  <Button unstyled type="button" onClick={() => onNavigate(miga.destino!)}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-1 text-sm underline-offset-4 hover:underline lg:min-h-8">
                    {indice === 0 && <Home aria-hidden="true" className="size-3.5" />}
                    {miga.titulo}
                  </Button>
                </BreadcrumbLink>
              ) : <BreadcrumbPage className="font-semibold text-foreground">{miga.titulo}</BreadcrumbPage>}
            </BreadcrumbItem>
          </Fragment>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  )
}
