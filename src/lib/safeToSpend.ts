import { addMonths, differenceInCalendarDays, format, parseISO, startOfMonth } from 'date-fns'
import { nextOccurrenceAfter, occurrencesBetween } from './schedule'
import type { Recurring, Settings, Transaction } from './types'

/*
 * The app's main number.
 *
 *   Safe to spend = income received this month
 *                 − everything spent this month
 *                 − recurring bills due before the next payday
 *
 * It errs on the careful side, so the number can be trusted:
 * - Income only counts once its date has arrived (no spending money you don't have yet).
 * - Spending counts every expense dated this month, including ones dated later this month.
 * - Bills are counted for every time they're due between today and payday.
 */

export interface UpcomingBill {
  recurringId: string
  merchant?: string
  categoryId: string
  amountCents: number
  date: string
}

export interface SafeToSpend {
  incomeCents: number
  spentCents: number
  billsCents: number
  /** Can be negative when spending and bills are more than income. */
  safeCents: number
  /** safeCents spread over the days left, rounded down. 0 when nothing is left. */
  perDayCents: number
  /** Days from today until payday, counting today and not payday. Always at least 1. */
  daysLeft: number
  /** Next payday, or the 1st of next month when payday isn't set. */
  payday: string
  paydaySet: boolean
  bills: UpcomingBill[]
}

interface Input {
  transactions: Transaction[]
  recurring: Recurring[]
  settings: Settings | null
  today: string // "YYYY-MM-DD"
}

export function nextPayday(settings: Settings | null, today: string): { date: string; isSet: boolean } {
  if (settings?.nextPayday) {
    // A stored payday in the past rolls forward to the next one.
    return { date: nextOccurrenceAfter(settings.nextPayday, settings.paydayFrequency, today), isSet: true }
  }
  return { date: format(startOfMonth(addMonths(parseISO(today), 1)), 'yyyy-MM-dd'), isSet: false }
}

export function upcomingBills(recurring: Recurring[], from: string, before: string): UpcomingBill[] {
  return recurring
    .filter((r) => r.type === 'expense')
    .flatMap((r) =>
      // Count from the schedule's anchor, but never before nextDate: earlier
      // dates have already been added as transactions.
      occurrencesBetween(r.startDate ?? r.nextDate, r.frequency, r.nextDate > from ? r.nextDate : from, before).map((date) => ({
        recurringId: r.id,
        merchant: r.merchant,
        categoryId: r.categoryId,
        amountCents: r.amountCents,
        date,
      })),
    )
    .sort((a, b) => a.date.localeCompare(b.date))
}

export function calculateSafeToSpend({ transactions, recurring, settings, today }: Input): SafeToSpend {
  const month = today.slice(0, 7) // "YYYY-MM"
  let incomeCents = 0
  let spentCents = 0

  for (const tx of transactions) {
    if (!tx.date.startsWith(month)) continue
    if (tx.type === 'income') {
      if (tx.date <= today) incomeCents += tx.amountCents
    } else {
      spentCents += tx.amountCents
    }
  }

  const payday = nextPayday(settings, today)
  const bills = upcomingBills(recurring, today, payday.date)
  const billsCents = bills.reduce((sum, bill) => sum + bill.amountCents, 0)
  const safeCents = incomeCents - spentCents - billsCents
  const daysLeft = Math.max(1, differenceInCalendarDays(parseISO(payday.date), parseISO(today)))

  return {
    incomeCents,
    spentCents,
    billsCents,
    safeCents,
    perDayCents: safeCents > 0 ? Math.floor(safeCents / daysLeft) : 0,
    daysLeft,
    payday: payday.date,
    paydaySet: payday.isSet,
    bills,
  }
}

/** Spending per category for one month ("YYYY-MM"), largest first. */
export function spendingByCategory(transactions: Transaction[], month: string): { categoryId: string; cents: number }[] {
  const totals = new Map<string, number>()
  for (const tx of transactions) {
    if (tx.type !== 'expense' || !tx.date.startsWith(month)) continue
    totals.set(tx.categoryId, (totals.get(tx.categoryId) ?? 0) + tx.amountCents)
  }
  return [...totals].map(([categoryId, cents]) => ({ categoryId, cents })).sort((a, b) => b.cents - a.cents)
}
