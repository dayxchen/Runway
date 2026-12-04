import { cn } from '../../lib/cn'
import { Chip } from './Chip'
import { handleRadioKeyDown } from './radioGroup'

export interface ChipOption<T extends string> {
  value: T
  label: string
}

interface ChipGroupProps<T extends string> {
  options: readonly ChipOption<T>[]
  value: T
  onChange: (value: T) => void
  /** Spoken name of the group, or pass labelledBy to point at a visible label. */
  label?: string
  labelledBy?: string
  variant?: 'choice' | 'filter'
  className?: string
}

/** Single-choice chips (category picker, Activity filters). Arrow keys move the selection. */
export function ChipGroup<T extends string>({ options, value, onChange, label, labelledBy, variant, className }: ChipGroupProps<T>) {
  const values = options.map((o) => o.value)

  return (
    <div
      role="radiogroup"
      aria-label={label}
      aria-labelledby={labelledBy}
      onKeyDown={(e) => handleRadioKeyDown(e, values, value, onChange)}
      className={cn('flex flex-wrap gap-2', className)}
    >
      {options.map((option) => (
        <Chip
          key={option.value}
          role="radio"
          variant={variant}
          selected={option.value === value}
          tabIndex={option.value === value ? 0 : -1}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </Chip>
      ))}
    </div>
  )
}
