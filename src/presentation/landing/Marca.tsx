/** Logotipo oficial de la empresa con el nombre del producto debajo. */
export function Marca() {
  return (
    <p className="flex flex-none flex-col items-end leading-none">
      <img src="/logo-innovasal.png" alt="INNOVASAL" width={512} height={137} className="h-7 w-auto mix-blend-multiply min-[400px]:h-8 sm:h-11" />
      <span className="mr-1 text-[9px] font-bold uppercase tracking-[0.34em] text-(--violeta) sm:text-[11px]">Finanzas</span>
    </p>
  )
}
