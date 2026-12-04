import { useEffect, useRef, type ReactNode, type RefObject } from 'react'
import { cn } from '../../lib/cn'

interface ModalProps {
  open: boolean
  onClose: () => void
  /** id of the heading that names the dialog. */
  labelledBy: string
  describedBy?: string
  /** Element to focus when the dialog opens (defaults to the first focusable one). */
  initialFocus?: RefObject<HTMLElement | null>
  /** Ignore Esc and backdrop clicks, e.g. while something is saving. */
  locked?: boolean
  /** Drop the default padding, for dialogs that lay out their own sections. */
  flush?: boolean
  className?: string
  children: ReactNode
}

/**
 * Modal built on the native <dialog>: the browser traps focus, makes the page
 * behind inert, and restores focus when it closes.
 */
export function Modal({ open, onClose, labelledBy, describedBy, initialFocus, locked = false, flush = false, className, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) {
      dialog.showModal()
      initialFocus?.current?.focus()
    }
    if (!open && dialog.open) dialog.close()
  }, [open, initialFocus])

  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      // Esc fires "cancel"; keep React state as the source of truth.
      onCancel={(e) => {
        e.preventDefault()
        if (!locked) onClose()
      }}
      // A click on the backdrop lands on the <dialog> element itself.
      onClick={(e) => e.target === e.currentTarget && !locked && onClose()}
      className={cn('m-auto w-[calc(100%-2.5rem)] max-w-[350px] rounded-sheet bg-surface text-ink backdrop:bg-ink/40', !flush && 'p-6', className)}
    >
      {children}
    </dialog>
  )
}
