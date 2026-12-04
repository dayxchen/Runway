import { cn } from '../../lib/cn'
import type { ChipOption } from './ChipGroup'
import { handleRadioKeyDown } from './radioGroup'

interface SegmentedControlProps<T extends string> {
  options: readonly ChipOption<T>[]
  value: T
  onChange: (value: T) => void
  label: string
  className?: string
}

/** Two or three equal segments on a paper track (Figma: Expense / Income toggle). */
export function SegmentedControl<T extends string>({ options, value, onChange, label, className }: SegmentedControlProps<T>) {
  const values = options.map((o) => o.value)

  return (
    <div
      role="radiogroup"
      aria-label={label}
      onKeyDown={(e) => handleRadioKeyDown(e, values, value, onChange)}
      className={cn('flex w-full rounded-field bg-paper p-1', className)}
    >
      {options.map((option) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(option.value)}
            className={cn(
              'flex-1 rounded-[10px] py-2.25 text-body transition-[background-color,color,box-shadow] duration-150',
              selected ? 'bg-surface font-semibold text-ink shadow-raised' : 'font-medium text-muted hover:text-ink',
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
