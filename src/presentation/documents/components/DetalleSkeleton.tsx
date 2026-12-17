import { Skeleton } from '../../shadcn/ui/skeleton'

const tarjeta = 'rounded-2xl border border-line bg-white p-5'

/** Silueta del detalle de un DTE: mismas tarjetas y alturas aproximadas para que la vista no salte. */
export function DetalleSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <div className={`${tarjeta} space-y-5`}>
        <Skeleton className="h-9 w-2/3" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[0, 1, 2].map((n) => (
            <div key={n} className="space-y-2">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-3 w-2/3" />
            </div>
          ))}
        </div>
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
      </div>
      <div className={`${tarjeta} space-y-4`}>
        <div className="flex items-center justify-between gap-4">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-9 w-36" />
        </div>
        <Skeleton className="h-7 w-3/4" />
        <Skeleton className="h-9 w-full" />
      </div>
      <div className={`${tarjeta} space-y-4`}>
        <Skeleton className="h-5 w-40" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Skeleton className="h-19" />
          <Skeleton className="h-19" />
          <Skeleton className="h-19" />
        </div>
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-44" />
      </div>
      <div className="flex items-center justify-between gap-4 rounded-2xl border border-line bg-white px-5 py-2.5">
        <Skeleton className="h-8 w-1/2" />
        <Skeleton className="h-9 w-40" />
      </div>
    </div>
  )
}
