import type { ButtonHTMLAttributes, ReactNode } from 'react'

type Variant =
  | 'primary'
  | 'secondary'
  | 'ghost'
  | 'danger'
  | 'dangerSolid'
  | 'info'
  | 'success'
  | 'stitchPrimary'
  | 'stitchSecondary'
  | 'stitchSoft'
type Size = 'sm' | 'md' | 'stitch' | 'stitchSm'

const variants: Record<Variant, string> = {
  primary:
    'bg-navy text-white shadow-[0_10px_20px_-14px_rgba(15,47,99,0.9)] hover:bg-navy-deep active:bg-navy-deep disabled:bg-slate-soft',
  secondary:
    'bg-white text-navy border border-line-strong hover:border-navy/40 hover:bg-surface-soft active:bg-[#eef4fb] disabled:text-slate-soft',
  ghost: 'text-navy hover:bg-navy/5 active:bg-navy/10 disabled:text-slate-soft',
  danger: 'text-danger bg-danger-soft border border-danger-line hover:bg-[#fde7e4]',
  dangerSolid:
    'bg-danger text-white border border-danger shadow-[0_10px_20px_-14px_rgba(180,35,24,0.9)] hover:bg-[#991b12] active:bg-[#7f150e] disabled:bg-slate-soft disabled:border-slate-soft',
  info: 'bg-sky-soft text-link border border-sky-line hover:bg-[#d9eefb] active:bg-[#cbe6f9]',
  success: 'bg-teal-soft text-teal-deep border border-teal-line hover:bg-[#d7f2ea] active:bg-[#cdf0e6] disabled:text-slate-soft',
  stitchPrimary:
    'bg-stitch-navy text-white shadow-[0_1px_2px_0_rgba(15,23,42,0.05)] hover:bg-stitch-navy-deep active:bg-stitch-navy-deep disabled:bg-stitch-line-strong disabled:text-white disabled:shadow-none',
  stitchSecondary:
    'bg-white text-stitch-navy border border-stitch-line-strong hover:border-stitch-navy/40 hover:bg-stitch-surface-soft active:bg-stitch-surface-muted disabled:text-stitch-outline disabled:hover:border-stitch-line-strong disabled:hover:bg-white',
  stitchSoft:
    'bg-stitch-teal-soft text-stitch-teal-ink border border-stitch-teal/20 hover:bg-[#d4eff1] active:bg-[#c6e8eb] disabled:bg-stitch-surface-soft disabled:text-stitch-outline',
}

const sizes: Record<Size, string> = {
  sm: 'h-8 gap-1.5 rounded-lg px-2.5 text-[12px] font-medium',
  md: 'h-10 gap-2 rounded-xl px-4 text-[13px] font-medium',
  stitch: 'h-10 gap-2 rounded-lg px-4 text-sm font-semibold',
  stitchSm: 'h-8 gap-1.5 rounded-lg px-3 text-xs font-semibold',
}

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size; children?: ReactNode }) {
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center transition-colors disabled:cursor-not-allowed ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}

export function IconButton({
  label,
  tone = 'default',
  revealTone = false,
  className = '',
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string
  tone?: 'default' | 'teal' | 'sky' | 'danger'
  revealTone?: boolean
  children: ReactNode
}) {
  const tones = {
    default: 'text-navy hover:bg-navy/5',
    teal: 'text-teal hover:bg-teal-soft',
    sky: 'text-link hover:bg-sky-soft',
    danger: 'text-danger hover:bg-danger-soft',
  }
  const interactiveTones = {
    default: 'enabled:hover:bg-navy/5 enabled:hover:text-navy enabled:focus-visible:bg-navy/5 enabled:focus-visible:text-navy',
    teal: 'enabled:hover:bg-teal-soft enabled:hover:text-teal enabled:focus-visible:bg-teal-soft enabled:focus-visible:text-teal',
    sky: 'enabled:hover:bg-sky-soft enabled:hover:text-link enabled:focus-visible:bg-sky-soft enabled:focus-visible:text-link',
    danger: 'enabled:hover:bg-danger-soft enabled:hover:text-danger enabled:focus-visible:bg-danger-soft enabled:focus-visible:text-danger',
  }

  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors disabled:cursor-not-allowed disabled:text-slate-soft disabled:hover:bg-transparent ${revealTone ? `text-slate ${interactiveTones[tone]}` : tones[tone]} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}
