import { LoaderCircle, RefreshCw } from 'lucide-react'
import type { ReactNode } from 'react'
import { HOME_CURRENCY, currencyName, formatRate, sanitizeRateInput } from '../../lib/currency'
import { formatShortDate } from '../../lib/dates'
import { formatMoney } from '../../lib/money'
import type { RateState } from '../../hooks/useExchangeRate'
import { Field } from '../ui/Field'

interface ConversionNoteProps {
  currency: string
  rateState: RateState & { retry: () => void }
  /** What's typed in the rate field, or null to use the fetched rate. */
  manualRate: string | null
  onManualRateChange: (value: string | null) => void
  /** The amount in US cents, once there's an amount and a rate. */
  usdCents: number | null
  rateError?: string
}

/** Small text button used for "Enter it yourself" / "Try again". */
function TextButton({ children, onClick, label }: { children: ReactNode; onClick: () => void; label?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="relative inline-flex items-center gap-1 font-semibold text-ink underline decoration-line decoration-2 underline-offset-4 hover:decoration-ink after:absolute after:-inset-x-1 after:-inset-y-3 after:content-['']"
    >
      {children}
    </button>
  )
}

/**
 * Under a foreign amount: what it comes to in US dollars and the rate used.
 * If the rate can't be fetched (offline, service down), the person types it.
 */
export function ConversionNote({ currency, rateState, manualRate, onManualRateChange, usdCents, rateError }: ConversionNoteProps) {
  if (rateState.status === 'none') return null

  // Only once there's an amount and a rate to work from.
  const usdLine = usdCents !== null && (
    <p className="font-display text-lead font-semibold text-ink">
      ≈ {formatMoney(usdCents)}
      <span className="sr-only"> in US dollars</span>
    </p>
  )

  // Typing the rate: either asked for, or the only way forward after an error.
  if (manualRate !== null || rateState.status === 'error') {
    return (
      <div className="flex w-full flex-col items-center gap-3">
        {usdLine}
        {rateState.status === 'error' && (
          <p role="status" className="text-center text-caption text-muted">
            {rateState.message} You can enter the rate yourself, or{' '}
            <TextButton onClick={rateState.retry}>
              <RefreshCw aria-hidden className="size-3.5" strokeWidth={2.5} />
              try again
            </TextButton>
            .
          </p>
        )}
        <Field
          className="w-full"
          label="Exchange rate"
          leadingText={`1 ${currency} =`}
          trailingText={HOME_CURRENCY}
          value={manualRate ?? ''}
          onChange={(e) => onManualRateChange(sanitizeRateInput(e.target.value))}
          placeholder="Rate"
          inputMode="decimal"
          autoComplete="off"
          enterKeyHint="next"
          hint={`How many US dollars 1 ${currencyName(currency)} was worth.`}
          error={rateError}
        />
        {rateState.status === 'ready' && !rateState.saved && (
          <p className="text-caption text-muted">
            <TextButton onClick={() => onManualRateChange(null)}>Use the rate from {formatShortDate(rateState.date)}</TextButton>
          </p>
        )}
      </div>
    )
  }

  if (rateState.status === 'loading') {
    return (
      <p role="status" className="flex items-center gap-2 text-caption text-muted">
        <LoaderCircle aria-hidden className="size-4 motion-safe:animate-spin" />
        Getting the exchange rate…
      </p>
    )
  }

  return (
    <div className="flex flex-col items-center gap-1">
      {usdLine}
      <p className="text-center text-caption text-muted">
        1 {currency} = {formatRate(rateState.rate)} {HOME_CURRENCY}
        {rateState.saved ? ', the rate saved with it. ' : `, rate from ${formatShortDate(rateState.date)}. `}
        <TextButton label="Change the exchange rate" onClick={() => onManualRateChange(formatRate(rateState.rate))}>
          Change
        </TextButton>
      </p>
    </div>
  )
}
