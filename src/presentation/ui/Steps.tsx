export function Steps({ current, items }: { current: number; items: string[] }) {
  return (
    <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
      {items.map((label, index) => {
        const step = index + 1
        const active = step === current
        const done = step < current
        return (
          <li key={label} className="flex items-center gap-2">
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold ${
                active
                  ? 'border-navy bg-navy text-white'
                  : done
                    ? 'border-teal bg-teal-soft text-[#0a7c6c]'
                    : 'border-line bg-white text-slate-soft'
              }`}
            >
              {done ? '✓' : step}
            </span>
            <span className={`text-[11.5px] ${active ? 'font-medium text-navy' : done ? 'text-[#0a7c6c]' : 'text-slate'}`}>
              {label}
            </span>
            {index < items.length - 1 ? <span className="text-slate-soft">→</span> : null}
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
      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-navy text-[11px] font-semibold text-white">
        {number}
      </span>
      <div className="min-w-0">
        <h2 className="font-display text-[14px] font-semibold text-navy">{title}</h2>
        {description ? <p className="text-[11.5px] leading-relaxed text-slate">{description}</p> : null}
      </div>
    </div>
  )
}
