import { useId, useRef } from 'react'
import { cn } from '../../lib/cn'
import { formatShortDate } from '../../lib/dates'
import { floorToDollar, formatMoney } from '../../lib/money'
import type { SafeToSpend } from '../../lib/safeToSpend'
import { Button } from '../ui/Button'
import { Modal } from '../ui/Modal'

interface SafeToSpendDetailsProps {
  summary: SafeToSpend
  open: boolean
  onClose: () => void
}

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={cn('flex items-baseline justify-between gap-3 py-2', strong && 'border-t border-line pt-3')}>
      <dt className={cn('text-body', strong ? 'font-semibold text-ink' : 'text-muted')}>{label}</dt>
      <dd className={cn('font-display whitespace-nowrap', strong ? 'text-heading font-bold' : 'text-button font-semibold')}>{value}</dd>
    </div>
  )
}

/** Shows the sum behind the big number, so people can check it and trust it. */
export function SafeToSpendDetails({ summary, open, onClose }: SafeToSpendDetailsProps) {
  const id = useId()
  const closeRef = useRef<HTMLButtonElement>(null)
  const billCount = summary.bills.length
  const until = summary.paydaySet ? `payday on ${formatShortDate(summary.payday)}` : 'the end of the month'

  return (
    <Modal open={open} onClose={onClose} labelledBy={`${id}-title`} initialFocus={closeRef}>
      <h2 id={`${id}-title`} className="font-display text-heading font-semibold">
        How we got this number
      </h2>

      <dl className="mt-4 flex flex-col">
        <Row label="Money in this month" value={formatMoney(summary.incomeCents)} />
        <Row label="Spent this month" value={formatMoney(-summary.spentCents)} />
        <Row
          label={`${billCount} ${billCount === 1 ? 'bill' : 'bills'} before payday`}
          value={formatMoney(-summary.billsCents)}
        />
        <Row label="Safe to spend" value={formatMoney(floorToDollar(summary.safeCents), { whole: true })} strong />
      </dl>

      <div className="mt-3 flex flex-col gap-2 text-caption text-muted">
        {summary.safeCents > 0 && summary.daysLeft > 1 && (
          <p>
            Spread over the {summary.daysLeft} days until {until}, that's about{' '}
            {formatMoney(floorToDollar(summary.perDayCents), { whole: true })} a day.
          </p>
        )}
        <p>Income counts once it arrives. We round down, so you're never shown more than you have.</p>
      </div>

      <Button ref={closeRef} block variant="secondary" className="mt-5" onClick={onClose}>
        Got it
      </Button>
    </Modal>
  )
}
