import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'
import { handleRadioKeyDown } from './radioGroup'

interface RadioGridProps<T extends string> {
  values: readonly T[]
  value: T
  onChange: (value: T) => void
  /** Spoken name of each option (the visible content is an icon or a color). */
  optionLabel: (value: T) => string
  renderOption: (value: T, selected: boolean) => ReactNode
  labelledBy: string
  className?: string
}

/**
 * A wrapping grid of visual choices (colors, icons) that behaves as one
 * radio group: Tab reaches the selected one, arrow keys move the selection.
 */
export function RadioGrid<T extends string>({ values, value, onChange, optionLabel, renderOption, labelledBy, className }: RadioGridProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-labelledby={labelledBy}
      onKeyDown={(e) => handleRadioKeyDown(e, values, value, onChange)}
      className={cn('flex flex-wrap gap-2', className)}
    >
      {values.map((option) => {
        const selected = option === value
        return (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={optionLabel(option)}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(option)}
            className="rounded-tile transition-[scale] duration-150 motion-safe:active:scale-95"
          >
            {renderOption(option, selected)}
          </button>
        )
      })}
    </div>
  )
}
