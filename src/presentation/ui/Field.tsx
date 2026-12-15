import { useId, type ReactNode } from 'react'

const estilosEtiqueta = {
  default: 'text-xs font-semibold text-slate',
  plain: 'text-xs font-semibold text-slate',
}

/** Label + hint + error accesibles para los controles del formulario. */
export function Field({
  label,
  htmlFor,
  hint,
  hintId,
  error,
  errorId,
  required = false,
  labelStyle = 'default',
  className = '',
  children,
}: {
  label: string
  /** Id del control. Si se omite, la etiqueta nombra al grupo que envuelve los controles. */
  htmlFor?: string
  hint?: string
  hintId?: string
  error?: string | null
  errorId?: string
  required?: boolean
  labelStyle?: keyof typeof estilosEtiqueta
  className?: string
  children: ReactNode
}) {
  const idGrupo = useId()
  const marcaRequerido = required ? <span className="ml-0.5 text-danger">*</span> : null
  const etiqueta = htmlFor ? (
    <label htmlFor={htmlFor} className={estilosEtiqueta[labelStyle]}>
      {label}
      {marcaRequerido}
    </label>
  ) : (
    <span id={idGrupo} className={estilosEtiqueta[labelStyle]}>
      {label}
      {marcaRequerido}
    </span>
  )

  const contenido = (
    <>
      {etiqueta}
      {children}
      {hint ? (
        <p id={hintId} className="text-xs leading-relaxed text-slate">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className="text-xs leading-relaxed text-danger">
          {error}
        </p>
      ) : null}
    </>
  )

  return htmlFor ? (
    <div className={`flex flex-col gap-1.5 ${className}`}>{contenido}</div>
  ) : (
    <div role="group" aria-labelledby={idGrupo} className={`flex flex-col gap-1.5 ${className}`}>
      {contenido}
    </div>
  )
}
