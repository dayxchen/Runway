import { useId, useRef } from 'react'
import { Button } from './Button'
import { Modal } from './Modal'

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

/** Asks before a destructive action. Focus starts on Cancel so Enter can't delete by accident. */
export function ConfirmDialog({ open, title, body, confirmLabel, cancelLabel = 'Cancel', busy = false, onConfirm, onCancel }: ConfirmDialogProps) {
  const id = useId()
  const cancelRef = useRef<HTMLButtonElement>(null)

  return (
    <Modal
      open={open}
      onClose={onCancel}
      labelledBy={`${id}-title`}
      describedBy={body ? `${id}-body` : undefined}
      initialFocus={cancelRef}
      locked={busy}
    >
      <h2 id={`${id}-title`} className="font-display text-heading font-semibold">
        {title}
      </h2>
      {body && (
        <p id={`${id}-body`} className="mt-2 text-body text-muted">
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
    </Modal>
  )
}
