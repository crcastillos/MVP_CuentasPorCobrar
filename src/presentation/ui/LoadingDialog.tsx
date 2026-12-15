import { useId } from 'react'
import { DialogShell } from './DialogShell'
import { SpinnerIcon } from './Icons'
import { useDialogFocus } from './useDialogFocus'

export function LoadingDialog({
  open,
  title = 'Procesando archivos…',
  message,
}: {
  open: boolean
  title?: string
  message: string
}) {
  const id = useId()
  const dialogRef = useDialogFocus<HTMLDivElement>({ open, onClose: () => {}, saving: true })

  return (
    <DialogShell
      open={open}
      dialogRef={dialogRef}
      titleId={`${id}-title`}
      describedBy={`${id}-message`}
      hideHeader
      showClose={false}
      closeOnBackdrop={false}
      saving
      onClose={() => {}}
      zIndex={70}
      size="xs"
      bodyClassName="p-6 text-center sm:p-8"
    >
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-teal-soft text-teal-deep">
        <SpinnerIcon className="h-7 w-7" />
      </span>
      <h2 id={`${id}-title`} className="mt-4 text-lg font-semibold text-navy">{title}</h2>
      <p id={`${id}-message`} className="mt-2 text-sm leading-relaxed text-slate">{message}</p>
    </DialogShell>
  )
}
