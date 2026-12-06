import { budgetStatus, type BudgetLevel } from '../lib/budgets'
import { cn } from '../lib/cn'
import { formatMoney } from '../lib/money'

interface BudgetRowProps {
  name: string
  spentCents: number
  limitCents: number
  /** How the limit is set, shown after the status, e.g. "25% of income". */
  basis?: string
  /**
   * Shown instead of the status when the limit is $0 because it's a share of
   * income and there's no income yet (so spending isn't shown as "over").
   */
  waitingText?: string
  /** Makes the row a button that opens the budget editor. */
  onEdit?: () => void
}

const fillColor: Record<BudgetLevel, string> = {
  ok: 'bg-ink',
  near: 'bg-marigold',
  over: 'bg-over',
}

function statusText(level: BudgetLevel, remainingCents: number): string {
  const amount = formatMoney(Math.abs(remainingCents), { whole: true })
  if (level === 'over') return `${amount} over`
  if (remainingCents === 0) return 'Right at the limit'
  if (level === 'near') return `${amount} left, close to the limit`
  return `${amount} left`
}

/** Category budget: name, "spent of limit", progress bar, status (Figma: Budget row). */
export function BudgetRow({ name, spentCents, limitCents, basis, waitingText, onEdit }: BudgetRowProps) {
  const waiting = limitCents === 0 && waitingText !== undefined
  const { percent, level, remainingCents } = waiting ? { percent: 0, level: 'ok' as const, remainingCents: 0 } : budgetStatus(spentCents, limitCents)
  const status = waiting ? waitingText : statusText(level, remainingCents)

  // Spans (not divs / p) so the whole row can sit inside a <button>.
  const content = (
    <>
      <span className="flex items-center gap-2">
        <span className="min-w-0 flex-1 truncate text-body font-semibold text-ink">{name}</span>
        <span className="shrink-0 text-label leading-5 font-medium text-muted">
          {/* "$182 of $0" reads like a mistake, so a waiting row just says what's spent. */}
          {waiting
            ? `${formatMoney(spentCents, { whole: true })} spent`
            : `${formatMoney(spentCents, { whole: true })} of ${formatMoney(limitCents, { whole: true })}`}
        </span>
      </span>
      {/* The text says the same thing, so the bar is hidden from screen readers. */}
      <span aria-hidden className="block h-2 overflow-hidden rounded-full bg-paper">
        <span
          className={cn('block h-full rounded-full motion-safe:transition-[width] motion-safe:duration-300', fillColor[level])}
          style={{ width: `${percent}%` }}
        />
      </span>
      <span className="text-caption text-muted">
        <span className={cn(level === 'over' && 'text-over')}>{status}</span>
        {basis && ` · ${basis}`}
      </span>
    </>
  )

  const layout = 'flex flex-col gap-2 py-3.5'
  if (!onEdit) return <div className={layout}>{content}</div>

  return (
    <button
      type="button"
      onClick={onEdit}
      aria-haspopup="dialog"
      // -mx-2/px-2 gives the hover and focus states room, like transaction rows.
      className={cn(layout, '-mx-2 w-[calc(100%+1rem)] rounded-tile px-2 text-left transition-colors hover:bg-paper/50')}
    >
      {content}
    </button>
  )
}
