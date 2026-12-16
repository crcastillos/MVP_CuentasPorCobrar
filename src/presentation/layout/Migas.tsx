import { Fragment } from 'react'
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@/presentation/shadcn/ui/breadcrumb'
import type { Destino, Miga } from './navegacion'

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
                  <button type="button" onClick={() => onNavigate(miga.destino!)}
                    className="inline-flex min-h-11 items-center rounded-md px-1 text-sm underline-offset-4 hover:underline lg:min-h-8">
                    {miga.titulo}
                  </button>
                </BreadcrumbLink>
              ) : <BreadcrumbPage>{miga.titulo}</BreadcrumbPage>}
            </BreadcrumbItem>
          </Fragment>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  )
}
