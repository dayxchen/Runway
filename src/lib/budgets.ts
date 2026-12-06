import { differenceInCalendarDays, endOfMonth, format, parseISO } from 'date-fns'
import { formatMoney } from './money'
import type { Budget, Category, Transaction } from './types'

export type BudgetLevel = 'ok' | 'near' | 'over'

export interface BudgetStatus {
  /** 0–100, for the bar width. Capped at 100 when over. */
  percent: number
  level: BudgetLevel
  /** Positive when there's money left, negative when over. */
  remainingCents: number
}

/** "Near" starts at 80% of the limit, per the design spec. */
const NEAR_THRESHOLD_PERCENT = 80

export function budgetStatus(spentCents: number, limitCents: number): BudgetStatus {
  const remainingCents = limitCents - spentCents
  // Integer math; a zero limit counts as fully used once anything is spent.
  const rawPercent = limitCents > 0 ? Math.floor((spentCents * 100) / limitCents) : spentCents > 0 ? 101 : 0
  const level: BudgetLevel = remainingCents < 0 ? 'over' : rawPercent >= NEAR_THRESHOLD_PERCENT ? 'near' : 'ok'
  return { percent: Math.max(0, Math.min(100, rawPercent)), level, remainingCents }
}

// --- A month of budgets ---


/**
 * Each category's limit in `month`: its latest entry at or before that month,
 * so a budget repeats until changed. Entries of 0 mean "removed" and are left out.
 */
export function effectiveBudgets(budgets: Budget[], month: string): Map<string, number> {
  const latest = new Map<string, Budget>()
  for (const budget of budgets) {
    if (budget.month > month) continue
    const current = latest.get(budget.categoryId)
    if (!current || budget.month > current.month) latest.set(budget.categoryId, budget)
  }
  const limits = new Map<string, number>()
  for (const [categoryId, budget] of latest) if (budget.limitCents > 0) limits.set(categoryId, budget.limitCents)
  return limits
}

export interface BudgetLine {
  category: Category
  limitCents: number
  spentCents: number
}

export interface MonthBudgets {
  /** Budgeted categories, in the person's category order. */
  lines: BudgetLine[]
  /** Spending categories with money spent this month but no budget, biggest first. */
  unbudgeted: { category: Category; spentCents: number }[]
  totalLimitCents: number
  /** Spending in budgeted categories only, so it compares with the total limit. */
  totalSpentCents: number
}

export function monthBudgets(budgets: Budget[], categories: Category[], transactions: Transaction[], month: string): MonthBudgets {
  const limits = effectiveBudgets(budgets, month)
  const spent = new Map<string, number>()
  for (const tx of transactions) {
    if (tx.type !== 'expense' || !tx.date.startsWith(month)) continue
    spent.set(tx.categoryId, (spent.get(tx.categoryId) ?? 0) + tx.amountCents)
  }

  const lines: BudgetLine[] = []
  const unbudgeted: MonthBudgets['unbudgeted'] = []
  for (const category of categories) {
    if (category.type !== 'expense') continue
    const spentCents = spent.get(category.id) ?? 0
    const limitCents = limits.get(category.id)
    if (limitCents !== undefined) lines.push({ category, limitCents, spentCents })
    else if (spentCents > 0) unbudgeted.push({ category, spentCents })
  }
  unbudgeted.sort((a, b) => b.spentCents - a.spentCents)

  return {
    lines,
    unbudgeted,
    totalLimitCents: lines.reduce((sum, l) => sum + l.limitCents, 0),
    totalSpentCents: lines.reduce((sum, l) => sum + l.spentCents, 0),
  }
}

/**
 * The sentence above the total bar (Figma: "You've used $516 of your $900
 * budget, with 27 days to go."), worded for past, current and future months.
 */
export function budgetSummary(month: string, today: string, totalSpentCents: number, totalLimitCents: number): string {
  const limit = formatMoney(totalLimitCents, { whole: true })
  const overBy = totalSpentCents - totalLimitCents
  const currentMonth = today.slice(0, 7)

  if (month > currentMonth) return `Your budget for ${format(parseISO(`${month}-01`), 'MMMM')} is ${limit}.`
  if (month < currentMonth) {
    return overBy > 0
      ? `You went ${formatMoney(overBy, { whole: true })} over your ${limit} budget.`
      : `You used ${formatMoney(totalSpentCents, { whole: true })} of your ${limit} budget.`
  }

  const daysLeft = differenceInCalendarDays(endOfMonth(parseISO(today)), parseISO(today))
  const tail = daysLeft === 0 ? ', and today is the last day.' : `, with ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} to go.`
  return overBy > 0
    ? `You're ${formatMoney(overBy, { whole: true })} over your ${limit} budget${tail}`
    : `You've used ${formatMoney(totalSpentCents, { whole: true })} of your ${limit} budget${tail}`
}
