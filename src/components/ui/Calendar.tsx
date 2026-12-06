import {
  addDays,
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
} from 'date-fns'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useId, useRef, useState, type KeyboardEvent, type Ref } from 'react'
import { cn } from '../../lib/cn'
import { todayISO } from '../../lib/dates'
import { IconButton } from './IconButton'

interface CalendarProps {
  /** Selected day, "YYYY-MM-DD". */
  value: string
  onSelect: (value: string) => void
  /** Earliest day that can be picked. */
  min?: string
  /** Gets the button of the day that starts with focus (for the dialog's initial focus). */
  focusRef?: Ref<HTMLButtonElement>
}

const toISO = (date: Date) => format(date, 'yyyy-MM-dd')

/** Weeks of the month, Sunday first; days from other months are null (blank cells). */
function monthWeeks(month: Date): (Date | null)[][] {
  const days = eachDayOfInterval({ start: startOfWeek(month), end: endOfWeek(endOfMonth(month)) })
  const weeks: (Date | null)[][] = []
  for (let i = 0; i < days.length; i += 7) {
    weeks.push(days.slice(i, i + 7).map((day) => (isSameMonth(day, month) ? day : null)))
  }
  return weeks
}

/** Where a key moves the focused day (WAI-ARIA date picker grid keys). */
function keyTarget(key: string, shift: boolean, day: Date): Date | null {
  switch (key) {
    case 'ArrowLeft':
      return addDays(day, -1)
    case 'ArrowRight':
      return addDays(day, 1)
    case 'ArrowUp':
      return addDays(day, -7)
    case 'ArrowDown':
      return addDays(day, 7)
    case 'Home':
      return startOfWeek(day)
    case 'End':
      return endOfWeek(day)
    case 'PageUp':
      return addMonths(day, shift ? -12 : -1)
    case 'PageDown':
      return addMonths(day, shift ? 12 : 1)
    default:
      return null
  }
}

/**
 * Month grid date picker. One day is in the tab order at a time; arrow keys
 * move by day and week, Page Up / Page Down by month, Enter picks.
 */
export function Calendar({ value, onSelect, min, focusRef }: CalendarProps) {
  const monthLabelId = useId()
  const gridRef = useRef<HTMLTableElement>(null)
  // The day that is focusable. Moving it to another month turns the page.
  const [focused, setFocused] = useState(value)
  // Only move real focus when the keyboard moved the day, not when a month button was used.
  const keyboardMove = useRef(false)

  const today = todayISO()
  const month = startOfMonth(parseISO(focused))
  const weeks = monthWeeks(month)
  const isDisabled = (iso: string) => min !== undefined && iso < min
  const prevMonthDisabled = min !== undefined && toISO(endOfMonth(addMonths(month, -1))) < min

  useEffect(() => {
    if (!keyboardMove.current) return
    keyboardMove.current = false
    gridRef.current?.querySelector<HTMLButtonElement>(`[data-date="${focused}"]`)?.focus()
  }, [focused])

  function handleKeyDown(event: KeyboardEvent) {
    const target = keyTarget(event.key, event.shiftKey, parseISO(focused))
    if (!target) return
    event.preventDefault()
    keyboardMove.current = true
    setFocused(toISO(target))
  }

  function turnMonth(step: number) {
    setFocused((current) => {
      const next = toISO(addMonths(parseISO(current), step))
      return min && next < min ? min : next
    })
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2 pl-1">
        <h3 id={monthLabelId} aria-live="polite" className="text-lead font-semibold text-ink">
          {format(month, 'MMMM yyyy')}
        </h3>
        <div className="flex gap-2">
          {/* aria-disabled rather than disabled: a disabled button drops keyboard focus to the page. */}
          <IconButton
            icon={ChevronLeft}
            label="Previous month"
            onClick={() => !prevMonthDisabled && turnMonth(-1)}
            aria-disabled={prevMonthDisabled || undefined}
            className="aria-disabled:cursor-not-allowed aria-disabled:opacity-40"
          />
          <IconButton icon={ChevronRight} label="Next month" onClick={() => turnMonth(1)} />
        </div>
      </div>

      <table ref={gridRef} role="grid" aria-labelledby={monthLabelId} onKeyDown={handleKeyDown} className="w-full table-fixed border-collapse">
        <thead>
          <tr>
            {weeks[0].map((_, i) => {
              const weekday = addDays(startOfWeek(month), i)
              return (
                <th key={i} scope="col" abbr={format(weekday, 'EEEE')} className="pb-1 text-micro font-semibold text-muted">
                  {format(weekday, 'EEEEE')}
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {/* Keyed by date, so turning the month makes new buttons instead of
              restyling old ones (which would animate the selection onto the wrong day). */}
          {weeks.map((week) => (
            <tr key={toISO(week.find(Boolean) as Date)}>
              {week.map((day, d) => {
                if (!day) return <td key={`blank-${d}`} />
                const iso = toISO(day)
                const selected = iso === value
                const disabled = isDisabled(iso)
                return (
                  <td key={iso} className="p-0.5 text-center">
                    <button
                      type="button"
                      ref={iso === focused ? focusRef : undefined}
                      data-date={iso}
                      tabIndex={iso === focused ? 0 : -1}
                      aria-label={format(day, 'EEEE, MMMM d, yyyy')}
                      aria-pressed={selected}
                      aria-current={iso === today ? 'date' : undefined}
                      aria-disabled={disabled || undefined}
                      onClick={() => !disabled && onSelect(iso)}
                      className={cn(
                        'relative mx-auto flex size-10 items-center justify-center rounded-full text-body tabular-nums',
                        'transition-[background-color,scale] duration-150',
                        selected
                          ? 'bg-marigold text-on-marigold'
                          : disabled
                            ? 'cursor-not-allowed text-muted opacity-50'
                            : 'text-ink hover:bg-paper',
                        !disabled && 'motion-safe:active:scale-95',
                        selected || iso === today ? 'font-bold' : 'font-medium',
                        // Today: a small dot under the number.
                        iso === today && 'after:absolute after:bottom-1 after:size-1 after:rounded-full after:bg-current after:content-[""]',
                      )}
                    >
                      {format(day, 'd')}
                    </button>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
