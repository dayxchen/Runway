import { cn } from '../../lib/cn'
import { floorToDollar, formatMoney } from '../../lib/money'

interface MonthSplitProps {
  spentCents: number
  billsCents: number
  /** What's left; negative values show as $0. */
  leftCents: number
}

/**
 * Three-part bar under the big number (Figma: Month split): spent, bills
 * due, left. Segment widths are proportional via flex-grow, so the 3px gaps
 * never throw the proportions off.
 */
export function MonthSplit({ spentCents, billsCents, leftCents }: MonthSplitProps) {
  const left = Math.max(0, leftCents)
  const segments = [
    { key: 'spent', label: 'Spent', cents: spentCents, color: 'bg-ink', value: formatMoney(spentCents, { whole: true }) },
    { key: 'bills', label: 'Bills due', cents: billsCents, color: 'bg-ink/35', value: formatMoney(billsCents, { whole: true }) },
    // Same rounding as the big number, so "Left" always matches it.
    { key: 'left', label: 'Left', cents: left, color: 'bg-surface', value: formatMoney(floorToDollar(left), { whole: true }) },
  ]

  return (
    <div className="flex flex-col gap-2.5 pt-5.5">
      {/* The legend below carries the numbers, so the bar itself is decorative. */}
      <div aria-hidden className="flex h-3 gap-[3px]">
        {segments
          .filter((s) => s.cents > 0)
          .map((s) => (
            <div key={s.key} className={cn('h-full min-w-1.5 rounded-md', s.color)} style={{ flexGrow: s.cents, flexBasis: 0 }} />
          ))}
      </div>
      <ul className="flex justify-between text-micro font-medium text-ink">
        {segments.map((s) => (
          <li key={s.key} className="flex items-center gap-1.5">
            <span aria-hidden className={cn('size-2 shrink-0 rounded-full', s.color)} />
            {s.label} {s.value}
          </li>
        ))}
      </ul>
    </div>
  )
}
