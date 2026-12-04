import { format, parseISO, subDays } from 'date-fns'
import { Calendar as CalendarIcon, X } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { cn } from '../../lib/cn'
import { friendlyDate, todayISO } from '../../lib/dates'
import { Calendar } from './Calendar'
import { Chip } from './Chip'
import { IconButton } from './IconButton'
import { Modal } from './Modal'

interface DateFieldProps {
  label: string
  value: string // "YYYY-MM-DD"
  onChange: (value: string) => void
  /** Earliest date that can be picked ("YYYY-MM-DD"). */
  min?: string
  hint?: string
  className?: string
}

/**
 * Shows a friendly date ("Today, Fri, Dec 4") like the Figma. Tapping it
 * opens our own calendar in a dialog, styled like the rest of the app
 * (instead of the browser's built-in date picker).
 */
export function DateField({ label, value, onChange, min, hint, className }: DateFieldProps) {
  const id = useId()
  const labelId = `${id}-label`
  const valueId = `${id}-value`
  const hintId = `${id}-hint`
  const titleId = `${id}-title`
  const [open, setOpen] = useState(false)
  const dayRef = useRef<HTMLButtonElement>(null)

  const today = todayISO()
  const yesterday = format(subDays(parseISO(today), 1), 'yyyy-MM-dd')
  // Quick picks, skipping any that are before `min`.
  const shortcuts = [
    { label: 'Today', date: today },
    { label: 'Yesterday', date: yesterday },
  ].filter((s) => !min || s.date >= min)

  function pick(date: string) {
    onChange(date)
    setOpen(false)
  }

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <span id={labelId} className="text-label font-semibold text-muted">
        {label}
      </span>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        // Read as "Date, Today, Fri, Dec 4".
        aria-labelledby={`${labelId} ${valueId}`}
        aria-describedby={hint ? hintId : undefined}
        className="flex items-center gap-2.5 rounded-field bg-paper px-3.5 py-3.25 text-left transition-colors duration-150 hover:bg-line"
      >
        <CalendarIcon aria-hidden className="size-5 shrink-0 text-muted" />
        <span id={valueId} className="flex-1 text-[16px] leading-5 text-ink">
          {friendlyDate(value)}
        </span>
      </button>
      {hint && (
        <p id={hintId} className="text-caption text-muted">
          {hint}
        </p>
      )}

      <Modal open={open} onClose={() => setOpen(false)} labelledBy={titleId} initialFocus={dayRef} flush className="px-4 pt-4 pb-5">
        <div className="flex items-center justify-between gap-3 pb-3 pl-1">
          <h2 id={titleId} className="font-display text-heading font-bold">
            {label}
          </h2>
          <IconButton icon={X} label="Close" onClick={() => setOpen(false)} />
        </div>
        {/* Mounted only while open, so it always starts on the selected month. */}
        {open && (
          <div className="flex flex-col gap-4">
            {shortcuts.length > 0 && (
              <div className="flex gap-2 pl-1">
                {shortcuts.map((s) => (
                  <Chip key={s.label} selected={value === s.date} onClick={() => pick(s.date)}>
                    {s.label}
                  </Chip>
                ))}
              </div>
            )}
            <Calendar value={value} onSelect={pick} min={min} focusRef={dayRef} />
          </div>
        )}
      </Modal>
    </div>
  )
}
