import { Info } from 'lucide-react'
import { Link } from 'react-router'
import { cn } from '../../lib/cn'
import { formatShortDate } from '../../lib/dates'
import { floorToDollar, formatMoney } from '../../lib/money'
import type { SafeToSpend } from '../../lib/safeToSpend'
import { ButtonLink } from '../ui/Button'
import { MonthSplit } from './MonthSplit'

interface SafeToSpendHeroProps {
  /** null while loading or when there's an error: the hero shows its frame only. */
  summary: SafeToSpend | null
  onExplain: () => void
}

/** Scale the 96px (6rem) Figma number down for long amounts so it stays on one line. */
function numberSize(text: string): string {
  if (text.length <= 5) return 'text-hero'
  if (text.length <= 7) return 'text-[min(4.5rem,18.46vw)] leading-[1.056]'
  return 'text-[min(3.5rem,14.36vw)] leading-[1.071]'
}

/**
 * The line under the number, read as its continuation:
 * "$284 / until payday on Fri, Dec 12. About $35 a day."
 */
function untilLine(summary: SafeToSpend): string {
  const when = summary.paydaySet
    ? summary.daysLeft === 1
      ? 'until payday tomorrow'
      : `until payday on ${formatShortDate(summary.payday)}`
    : 'until the end of the month'

  if (summary.safeCents < 0) return `That's more than you have ${when}.`
  if (summary.safeCents < 100) return `Nothing left to spend ${when}.`
  // With one day left, a per-day amount would just repeat the big number.
  if (summary.daysLeft === 1) return `${when}.`
  return `${when}. About ${formatMoney(floorToDollar(summary.perDayCents), { whole: true })} a day.`
}

/** The yellow hero (Figma: Dashboard › Hero). The whole app is built around this number. */
export function SafeToSpendHero({ summary, onExplain }: SafeToSpendHeroProps) {
  const hasIncome = summary !== null && summary.incomeCents > 0
  const amount = summary ? formatMoney(floorToDollar(summary.safeCents), { whole: true }) : ''

  return (
    <section
      aria-labelledby="safe-to-spend"
      // Always the light palette: navy on marigold reads well in both themes.
      data-theme="light"
      className="rounded-b-hero bg-marigold px-6 pt-[calc(env(safe-area-inset-top)+1rem)] pb-7 text-ink"
    >
      <p className="flex min-h-9 items-center text-button font-semibold">Hi there</p>

      <div className="flex flex-col gap-1 pt-7">
        <div className="flex items-center gap-1.5">
          <h1 id="safe-to-spend" className="text-button font-medium">
            Safe to spend
          </h1>
          {hasIncome && (
            <button
              type="button"
              onClick={onExplain}
              aria-label="How is this worked out?"
              aria-haspopup="dialog"
              className="relative flex size-6 items-center justify-center rounded-full text-ink/70 transition-colors after:absolute after:-inset-2.5 after:content-[''] hover:text-ink"
            >
              <Info aria-hidden className="size-4.5" />
            </button>
          )}
        </div>

        {summary && hasIncome && (
          <>
            <p className={cn('font-display font-bold tracking-[-0.04em]', numberSize(amount))}>{amount}</p>
            <p className="text-body leading-[1.3125rem]">
              {untilLine(summary)}
              {!summary.paydaySet && (
                <>
                  {' '}
                  <Link to="/settings/payday" className="font-semibold underline underline-offset-2">
                    Set your payday
                  </Link>
                </>
              )}
            </p>
          </>
        )}

        {summary && !hasIncome && (
          <div className="flex flex-col items-start gap-4 pt-1">
            <p className="text-body leading-[1.3125rem]">
              Add the money you've received this month, and we'll work out what's safe to spend until payday.
            </p>
            <ButtonLink to="/add?type=income" size="sm">
              Add income
            </ButtonLink>
          </div>
        )}
      </div>

      {summary && hasIncome && (
        <MonthSplit spentCents={summary.spentCents} billsCents={summary.billsCents} leftCents={summary.safeCents} />
      )}
    </section>
  )
}
