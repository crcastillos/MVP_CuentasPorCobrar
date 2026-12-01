export function EmptySearchIllustration({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 160" className={className} role="img" aria-label="Sin resultados de búsqueda">
      {/* fondo */}
      <ellipse cx="100" cy="84" rx="78" ry="58" fill="#eef4fb" />
      <ellipse cx="100" cy="84" rx="66" ry="48" fill="#f4f8fd" />

      {/* ventana / listado */}
      <rect x="36" y="28" width="112" height="88" rx="8" fill="#ffffff" stroke="#d6e3f1" />
      <rect x="36" y="28" width="112" height="18" rx="8" fill="#eaf1f9" />
      <rect x="36" y="40" width="112" height="6" fill="#eaf1f9" />
      <circle cx="48" cy="37" r="3" fill="#b9cbe0" />
      <circle cx="59" cy="37" r="3" fill="#b9cbe0" />
      <circle cx="70" cy="37" r="3" fill="#b9cbe0" />

      {/* filas */}
      <rect x="48" y="56" width="18" height="10" rx="2" fill="#dbe6f3" />
      <rect x="72" y="58" width="50" height="5" rx="2.5" fill="#e4ecf6" />
      <rect x="48" y="72" width="18" height="10" rx="2" fill="#dbe6f3" />
      <rect x="72" y="74" width="42" height="5" rx="2.5" fill="#e4ecf6" />
      <rect x="48" y="88" width="18" height="10" rx="2" fill="#dbe6f3" />
      <rect x="72" y="90" width="36" height="5" rx="2.5" fill="#e4ecf6" />

      {/* lupa con X */}
      <circle cx="130" cy="88" r="26" fill="#ffffff" stroke="#94a7bd" strokeWidth="6" />
      <path d="m149 107 18 18" stroke="#94a7bd" strokeWidth="8" strokeLinecap="round" />
      <path d="m121 79 16 16M137 79l-16 16" stroke="#94a7bd" strokeWidth="5" strokeLinecap="round" />
    </svg>
  )
}
