import { budgetStatus, type BudgetLevel } from '../lib/budgets'
import { cn } from '../lib/cn'
import { formatMoney } from '../lib/money'

interface BudgetRowProps {
  name: string
  spentCents: number
  limitCents: number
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
export function BudgetRow({ name, spentCents, limitCents }: BudgetRowProps) {
  const { percent, level, remainingCents } = budgetStatus(spentCents, limitCents)

  return (
    <div className="flex flex-col gap-2 py-3.5">
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1 truncate text-body font-semibold text-ink">{name}</span>
        <span className="shrink-0 text-label leading-5 font-medium text-muted">
          {formatMoney(spentCents, { whole: true })} of {formatMoney(limitCents, { whole: true })}
        </span>
      </div>
      {/* The text below says the same thing, so the bar is hidden from screen readers. */}
      <div aria-hidden className="h-2 overflow-hidden rounded-full bg-paper">
        <div className={cn('h-full rounded-full motion-safe:transition-[width] motion-safe:duration-300', fillColor[level])} style={{ width: `${percent}%` }} />
      </div>
      <p className={cn('text-caption', level === 'over' ? 'text-over' : 'text-muted')}>{statusText(level, remainingCents)}</p>
    </div>
  )
}
