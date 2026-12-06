import { ChevronDown } from 'lucide-react'
import { useId, type ReactNode, type Ref } from 'react'
import { cn } from '../../lib/cn'
import { currencyName, currencyPluralName, currencySymbol } from '../../lib/currency'
import { minorUnitDigits, parseMoney, sanitizeAmountInput, toAmountInput } from '../../lib/money'

interface AmountInputProps {
  value: string
  onChange: (value: string) => void
  /** ISO code of the amount being typed, e.g. "USD" or "EUR". */
  currency: string
  /** Opens the currency picker. Without it the pill is just a label. */
  onCurrencyClick?: () => void
  error?: string
  autoFocus?: boolean
  inputRef?: Ref<HTMLInputElement>
  /** Shown under the currency pill, e.g. the conversion to US dollars. */
  children?: ReactNode
}

/** Shrink the 72px (4.5rem) Figma size for long amounts so they always fit on one line. */
function sizeFor(text: string): string {
  if (text.length <= 7) return 'text-display'
  if (text.length <= 9) return 'text-[min(3.5rem,14.36vw)] leading-[1.071]'
  return 'text-[min(2.75rem,11.28vw)] leading-[1.091]'
}

/**
 * The big editable amount (Figma: "$6.50"). It's a real text input that
 * sizes itself to its content: an invisible copy of the text in the same
 * grid cell sets the width.
 */
export function AmountInput({ value, onChange, currency, onCurrencyClick, error, autoFocus, inputRef, children }: AmountInputProps) {
  const id = useId()
  const errorId = `${id}-error`
  const empty = value === ''
  const symbol = currencySymbol(currency)
  // "€" sits at full size like "$"; letter codes ("CHF", "CA$") are set smaller.
  const shortSymbol = symbol.length === 1

  return (
    <div className="flex flex-col items-center gap-3 px-5 pt-9 pb-8">
      <label htmlFor={id} className="sr-only">
        Amount in {currencyPluralName(currency)}
      </label>
      <div
        className={cn(
          'flex max-w-full items-baseline font-display font-bold tracking-[-0.03em]',
          // Focus cue that fits the design: a marigold underline under the number.
          'border-b-[3px] border-transparent has-[input:focus]:border-marigold',
          sizeFor((shortSymbol ? symbol : 'xx') + value),
          empty ? 'text-muted' : 'text-ink',
        )}
      >
        <span aria-hidden className={cn(!shortSymbol && 'mr-[0.12em] text-[0.45em] tracking-normal')}>
          {symbol}
        </span>
        <span className="inline-grid">
          <span aria-hidden className="invisible col-start-1 row-start-1 whitespace-pre">
            {value || '0'}
          </span>
          <input
            ref={inputRef}
            id={id}
            value={value}
            onChange={(e) => onChange(sanitizeAmountInput(e.target.value, currency))}
            // Tidy up on blur: "6.5" → "6.50", "6." → "6".
            onBlur={() => {
              const minor = parseMoney(value, currency)
              onChange(minor ? toAmountInput(minor, currency) : '')
            }}
            placeholder="0"
            // Yen and other whole-number currencies get the plain number pad.
            inputMode={minorUnitDigits(currency) === 0 ? 'numeric' : 'decimal'}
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

      {!onCurrencyClick ? (
        <span className="rounded-full bg-paper px-3 py-1.5 text-[0.8125rem] leading-4 font-semibold text-ink">{currency}</span>
      ) : (
        <button
          type="button"
          onClick={onCurrencyClick}
          aria-haspopup="dialog"
          aria-label={`${currency}, ${currencyName(currency)}. Change currency`}
          className={cn(
            'relative inline-flex items-center gap-1 rounded-full bg-paper py-1.5 pr-2 pl-3 text-[0.8125rem] leading-4 font-semibold text-ink',
            'transition-colors duration-150 hover:bg-line',
            // 28px pill, 44px tap area.
            'after:absolute after:-inset-x-1 after:-inset-y-2 after:content-[""]',
          )}
        >
          {currency}
          <ChevronDown aria-hidden className="size-3.5" strokeWidth={2.5} />
        </button>
      )}

      {error && (
        <p id={errorId} role="alert" className="text-caption font-medium text-over">
          {error}
        </p>
      )}

      {children}
    </div>
  )
}
