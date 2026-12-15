import type { InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'

const controlBase =
  'w-full min-w-0 rounded-lg border border-line-strong bg-white px-3 py-2 text-sm text-ink transition-colors placeholder:text-slate-soft focus:border-teal focus:outline-none focus:ring-2 focus:ring-teal/15 disabled:cursor-not-allowed disabled:bg-surface-soft disabled:text-slate aria-invalid:border-danger aria-invalid:ring-danger/15'

export const controlClassName = `${controlBase} min-h-10`
export const controlAreaClassName = `${controlBase} min-h-24 resize-y`

export function TextInput({ className = '', ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${controlClassName} ${className}`} />
}

export function SelectInput({ className = '', ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${controlClassName} ${className}`} />
}

export function TextareaInput({ className = '', ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${controlAreaClassName} ${className}`} />
}
