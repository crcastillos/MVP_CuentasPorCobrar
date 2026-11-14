export function DeleteIllustration({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 200" className={className} role="img" aria-label="Ilustración de documento con advertencia y papelera">
      {/* fondo suave */}
      <circle cx="132" cy="102" r="78" fill="#fdeaea" />
      <circle cx="132" cy="102" r="86" fill="#fdf3f3" opacity="0.6" />

      {/* documento */}
      <rect x="56" y="28" width="74" height="96" rx="8" fill="#e5edf8" />
      <path d="M103 28h20a7 7 0 0 1 7 7v21z" fill="#cfdcef" />
      <path d="M71 58h40M71 72h40M71 86h27" stroke="#b9cbe3" strokeWidth="5" strokeLinecap="round" />

      {/* advertencia */}
      <circle cx="177" cy="40" r="24" fill="#ef4444" />
      <path d="M177 28v14M177 50v1" stroke="#fff" strokeWidth="5" strokeLinecap="round" />

      {/* flecha */}
      <path d="M112 105c12 20 22 27 36 33" stroke="#ef4444" strokeWidth="6" fill="none" strokeLinecap="round" />
      <path d="m146 131 6 8-11 1z" fill="#ef4444" />

      {/* papelera */}
      <rect x="149" y="128" width="64" height="9" rx="4" fill="#e03838" />
      <rect x="172" y="121" width="18" height="7" rx="3" fill="#e03838" />
      <path d="M153 137h56l-6 42a7 7 0 0 1-7 6h-30a7 7 0 0 1-7-6z" fill="#ef4444" />
      <path d="M166 146v28M181 146v28M196 146v28" stroke="#f9bcbc" strokeWidth="4" strokeLinecap="round" />

      {/* líneas decorativas */}
      <path d="M207 80l7-4M213 88l7-4M201 73l7-4" stroke="#f3b0b0" strokeWidth="4" strokeLinecap="round" />
      <path d="M55 150l-7 4M52 142l-7 4" stroke="#f3b0b0" strokeWidth="4" strokeLinecap="round" />
    </svg>
  )
}
