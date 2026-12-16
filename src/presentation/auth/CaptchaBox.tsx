import { useCallback, useEffect, useRef, useState } from 'react'
import { getCaptcha } from '../../infrastructure/http/auth'
import { Button } from '@/presentation/shadcn/ui/button'
import { Input } from '@/presentation/shadcn/ui/input'
import { Alert, AlertDescription } from '@/presentation/shadcn/ui/alert'
import { AlertIcon, RefreshIcon } from '../ui/Icons'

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
            <span className="text-xs text-slate">Cargando…</span>
          )}
        </div>
        <Button variant="outline" size="icon"
          type="button"
          onClick={() => void load()}
          disabled={loading || disabled}
          aria-label="Generar nuevo CAPTCHA"
          className="rounded-lg text-navy shadow-none"
        >
          <RefreshIcon className="h-4 w-4" />
        </Button>
      </div>
      <Input
        id={inputId}
        aria-describedby={error && inputId ? `${inputId}-aviso` : undefined}
        placeholder="Escribe los caracteres de la imagen"
        value={value.answer}
        onChange={(event) => onChange({ ...value, answer: event.target.value })}
        disabled={disabled}
        autoComplete="off"
      />
      {error ? (
        <Alert variant="destructive" id={inputId ? `${inputId}-aviso` : undefined} className="border-danger-line px-3 py-2">
          <AlertIcon />
          <AlertDescription>{error} Genera una imagen nueva para continuar.</AlertDescription>
        </Alert>
      ) : null}
    </div>
  )
}
