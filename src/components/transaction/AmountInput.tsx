import { useId, type Ref } from 'react'
import { cn } from '../../lib/cn'
import { parseMoney, sanitizeAmountInput, toAmountInput } from '../../lib/money'

interface AmountInputProps {
  value: string
  onChange: (value: string) => void
  error?: string
  autoFocus?: boolean
  inputRef?: Ref<HTMLInputElement>
}

/** Shrink the 72px Figma size for long amounts so they always fit on one line. */
function sizeFor(text: string): string {
  if (text.length <= 6) return 'text-display'
  if (text.length <= 8) return 'text-[56px] leading-[60px]'
  return 'text-[44px] leading-[48px]'
}

/**
 * The big editable amount (Figma: "$6.50"). It's a real text input that
 * sizes itself to its content: an invisible copy of the text in the same
 * grid cell sets the width.
 */
export function AmountInput({ value, onChange, error, autoFocus, inputRef }: AmountInputProps) {
  const id = useId()
  const errorId = `${id}-error`
  const empty = value === ''

  return (
    <div className="flex flex-col items-center gap-3 px-5 pt-9 pb-8">
      <label htmlFor={id} className="sr-only">
        Amount in US dollars
      </label>
      <div
        className={cn(
          'flex max-w-full items-baseline font-display font-bold tracking-[-0.03em]',
          // Focus cue that fits the design: a marigold underline under the number.
          'border-b-[3px] border-transparent has-[input:focus]:border-marigold',
          sizeFor(value),
          empty ? 'text-muted' : 'text-ink',
        )}
      >
        <span aria-hidden>$</span>
        <span className="inline-grid">
          <span aria-hidden className="invisible col-start-1 row-start-1 whitespace-pre">
            {value || '0'}
          </span>
          <input
            ref={inputRef}
            id={id}
            value={value}
            onChange={(e) => onChange(sanitizeAmountInput(e.target.value))}
            // Tidy up on blur: "6.5" → "6.50", "6." → "6".
            onBlur={() => {
              const cents = parseMoney(value)
              onChange(cents ? toAmountInput(cents) : '')
            }}
            placeholder="0"
            inputMode="decimal"
            enterKeyHint="next"
            autoComplete="off"
            autoFocus={autoFocus}
            size={1}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            className="col-start-1 row-start-1 w-full min-w-0 bg-transparent p-0 caret-ink outline-none placeholder:text-muted"
          />
        </span>
      </div>

      {/* Currency picker arrives in Phase 4. */}
      <span className="rounded-full bg-paper px-3 py-1.5 text-[13px] leading-4 font-semibold text-ink">USD</span>

      {error && (
        <p id={errorId} role="alert" className="text-caption font-medium text-over">
          {error}
        </p>
      )}
    </div>
  )
}
