import { useEffect, useRef } from 'react'
import { Button } from './Button'

interface ConfirmDialogProps {
  open: boolean
  title: string
  body?: string
  confirmLabel: string
  cancelLabel?: string
  /** Shows a spinner on the confirm button while the action runs. */
  busy?: boolean
  onConfirm: () => void
  onCancel: () => void
}

/**
 * Modal confirmation built on the native <dialog>: focus is trapped, Esc
 * closes it and the page behind is inert, all handled by the browser.
 */
export function ConfirmDialog({ open, title, body, confirmLabel, cancelLabel = 'Cancel', busy = false, onConfirm, onCancel }: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) {
      dialog.showModal()
      // Start on the safe choice so Enter doesn't delete by accident.
      cancelRef.current?.focus()
    }
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-labelledby="confirm-title"
      aria-describedby={body ? 'confirm-body' : undefined}
      // Esc fires "cancel"; keep React state as the source of truth.
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) onCancel()
      }}
      // A click on the backdrop lands on the <dialog> element itself.
      onClick={(e) => e.target === e.currentTarget && !busy && onCancel()}
      className="m-auto w-[calc(100%-2.5rem)] max-w-[350px] rounded-sheet bg-surface p-6 text-ink backdrop:bg-ink/40"
    >
      <h2 id="confirm-title" className="font-display text-heading font-semibold">
        {title}
      </h2>
      {body && (
        <p id="confirm-body" className="mt-2 text-body text-muted">
          {body}
        </p>
      )}
      <div className="mt-6 flex flex-col gap-2">
        <Button variant="danger" block loading={busy} onClick={onConfirm}>
          {confirmLabel}
        </Button>
        <Button ref={cancelRef} variant="ghost" block disabled={busy} onClick={onCancel}>
          {cancelLabel}
        </Button>
      </div>
    </dialog>
  )
}
