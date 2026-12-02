export function Steps({ current, items }: { current: number; items: string[] }) {
  return (
    <ol className="flex items-center gap-2 overflow-x-auto pb-0.5">
      {items.map((label, index) => {
        const step = index + 1
        const active = step === current
        const done = step < current
        return (
          <li key={label} className="flex shrink-0 items-center gap-1.5">
            <span
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-semibold ${
                active
                  ? 'border-navy bg-navy text-white'
                  : done
                    ? 'border-teal bg-teal-soft text-[#0a7c6c]'
                    : 'border-line bg-white text-slate-soft'
              }`}
            >
              {done ? '✓' : step}
            </span>
            <span className={`whitespace-nowrap text-[11px] ${active ? 'font-medium text-navy' : done ? 'text-[#0a7c6c]' : 'text-slate'}`}>
              {label}
            </span>
            {index < items.length - 1 ? <span className="text-[10px] text-slate-soft">→</span> : null}
          </li>
        )
      })}
    </ol>
  )
}

export function StepHeading({
  number,
  title,
  description,
}: {
  number: number
  title: string
  description?: string
}) {
  return (
    <div className="mb-2 flex items-start gap-2">
      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-navy text-[10px] font-semibold text-white">
        {number}
      </span>
      <div className="min-w-0">
        <h2 className="font-display text-[13px] font-semibold leading-tight text-navy">{title}</h2>
        {description ? <p className="mt-0.5 text-[11px] leading-snug text-slate">{description}</p> : null}
      </div>
    </div>
  )
}
