import { formatShortDate } from '../../lib/dates'
import { formatMoney } from '../../lib/money'
import type { UpcomingBill } from '../../lib/safeToSpend'
import type { Category } from '../../lib/types'

interface ComingUpProps {
  bills: UpcomingBill[]
  categoryById: Map<string, Category>
}

/** "$45" for round amounts, "$12.99" otherwise, as in the Figma cards. */
function billAmount(cents: number): string {
  return formatMoney(cents, { whole: cents % 100 === 0 })
}

/** Bills due before payday (Figma: Coming up). Two cards per row; more scroll sideways. */
export function ComingUp({ bills, categoryById }: ComingUpProps) {
  return (
    <section aria-labelledby="coming-up" className="flex flex-col gap-3">
      <h2 id="coming-up" className="font-display text-heading font-semibold text-ink">
        Coming up
      </h2>

      {bills.length === 0 ? (
        <div className="rounded-button bg-surface px-4 py-3.5">
          <p className="text-body font-semibold text-ink">No bills before payday</p>
          <p className="text-caption text-muted">Recurring bills like rent or your phone will show up here.</p>
        </div>
      ) : (
        // Bleeds to the screen edge so cards can scroll under it.
        <ul className="-mx-5 flex snap-x snap-mandatory scroll-px-5 gap-2.5 overflow-x-auto px-5 [scrollbar-width:none]">
          {bills.map((bill) => (
            <li
              key={`${bill.recurringId}-${bill.date}`}
              className="flex min-w-[calc(50%-5px)] flex-1 shrink-0 snap-start flex-col gap-0.5 rounded-button bg-surface px-4 py-3.5"
            >
              <span className="truncate text-body font-semibold text-ink">
                {bill.merchant || categoryById.get(bill.categoryId)?.name || 'Bill'}
              </span>
              <span className="text-caption whitespace-nowrap text-muted">
                {billAmount(bill.amountCents)} on {formatShortDate(bill.date)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
