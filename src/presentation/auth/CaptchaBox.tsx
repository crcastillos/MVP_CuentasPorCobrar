import { useCallback, useEffect, useRef, useState } from 'react'
import { getCaptcha } from '../../infrastructure/http/auth'
import { RefreshIcon } from '../ui/Icons'

export interface CaptchaValue {
  challengeId: string
  answer: string
}

export function CaptchaBox({
  inputId,
  value,
  onChange,
  disabled,
}: {
  inputId?: string
  value: CaptchaValue
  onChange: (value: CaptchaValue) => void
  disabled?: boolean
}) {
  const [image, setImage] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const fresh = await getCaptcha()
      setImage(fresh.image)
      onChangeRef.current({ challengeId: fresh.challengeId, answer: '' })
    } catch {
      setError('No se pudo cargar el CAPTCHA.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2">
        <div className="flex h-[64px] w-[180px] items-center justify-center overflow-hidden rounded-lg border border-line bg-mist">
          {image ? (
            <img src={image} alt="CAPTCHA" className="h-full w-full object-cover" />
          ) : (
            <span className="text-[11px] text-slate">Cargando…</span>
          )}
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading || disabled}
          aria-label="Generar nuevo CAPTCHA"
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-line text-navy hover:bg-navy/5 disabled:opacity-60"
        >
          <RefreshIcon className="h-4 w-4" />
        </button>
      </div>
      <input
        id={inputId}
        className="rounded-lg border border-line px-3 py-2 text-[13px] text-ink focus:border-navy/40 focus:outline-none"
        placeholder="Escribe los caracteres de la imagen"
        value={value.answer}
        onChange={(event) => onChange({ ...value, answer: event.target.value })}
        disabled={disabled}
        autoComplete="off"
      />
      {error ? <p className="text-[11px] text-danger">{error}</p> : null}
    </div>
  )
}
