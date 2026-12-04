import { Calendar } from 'lucide-react'
import { useId } from 'react'
import { cn } from '../../lib/cn'
import { friendlyDate, todayISO } from '../../lib/dates'

interface DateFieldProps {
  label: string
  value: string // "YYYY-MM-DD"
  onChange: (value: string) => void
  /** Earliest date the picker allows ("YYYY-MM-DD"). */
  min?: string
  hint?: string
  className?: string
}

/**
 * Shows a friendly date ("Today, Fri, Dec 4") like the Figma, while a real
 * <input type="date"> sits invisibly on top: tapping anywhere opens the
 * phone's native date picker, and screen readers get the native control.
 */
export function DateField({ label, value, onChange, min, hint, className }: DateFieldProps) {
  const id = useId()
  const hintId = `${id}-hint`

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <label htmlFor={id} className="text-label font-semibold text-muted">
        {label}
      </label>
      <div className="relative flex items-center gap-2.5 rounded-field bg-paper px-3.5 py-3.25 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-ink">
        <Calendar aria-hidden className="size-5 shrink-0 text-muted" />
        <span aria-hidden className="flex-1 text-[16px] leading-5 text-ink">
          {friendlyDate(value)}
        </span>
        <input
          id={id}
          type="date"
          required
          min={min}
          aria-describedby={hint ? hintId : undefined}
          value={value}
          // Clearing the native input gives "", which isn't a valid date: fall back to today.
          onChange={(e) => onChange(e.target.value || todayISO())}
          // Desktop browsers only open the picker from the tiny icon, so open it on any click.
          onClick={(e) => {
            try {
              e.currentTarget.showPicker?.()
            } catch {
              // Not allowed here (e.g. inside an iframe): the native control still works.
            }
          }}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
        />
      </div>
      {hint && (
        <p id={hintId} className="text-caption text-muted">
          {hint}
        </p>
      )}
    </div>
  )
}
