import { addMonths, differenceInCalendarDays, endOfMonth, format, parseISO } from 'date-fns'
import { formatMoney } from './money'
import { occurrencesBetween } from './schedule'
import type { Budget, Category, Recurring, Transaction } from './types'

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

/** How a budget's limit is set: a fixed amount, or a share of the month's income. */
export type BudgetRule = { kind: 'amount'; cents: number } | { kind: 'percent'; percent: number }

function ruleOf(budget: Budget): BudgetRule | null {
  if (budget.percentOfIncome) return { kind: 'percent', percent: budget.percentOfIncome }
  return budget.limitCents > 0 ? { kind: 'amount', cents: budget.limitCents } : null
}

/**
 * Each category's rule in `month`: its latest entry at or before that month,
 * so a budget repeats until changed. Removed budgets are left out.
 */
export function effectiveBudgets(budgets: Budget[], month: string): Map<string, BudgetRule> {
  const latest = new Map<string, Budget>()
  for (const budget of budgets) {
    if (budget.month > month) continue
    const current = latest.get(budget.categoryId)
    if (!current || budget.month > current.month) latest.set(budget.categoryId, budget)
  }
  const rules = new Map<string, BudgetRule>()
  for (const [categoryId, budget] of latest) {
    const rule = ruleOf(budget)
    if (rule) rules.set(categoryId, rule)
  }
  return rules
}

/** 25% of $2,240.00 → $560.00. Rounded down, so a budget never promises more than the income. */
export function percentOfIncome(incomeCents: number, percent: number): number {
  return Math.floor((incomeCents * percent) / 100)
}

export interface MonthIncome {
  /** Income transactions dated in the month. */
  recordedCents: number
  /** Recurring income still to be added this month (paychecks not yet paid). */
  expectedCents: number
  totalCents: number
}

/**
 * The income that percentage budgets are based on: what's been recorded for
 * the month plus recurring income still due before it ends. Counting the
 * expected paychecks keeps a "25% of income" budget steady from the 1st,
 * instead of starting at $0 and jumping on payday.
 */
export function monthIncome(transactions: Transaction[], recurring: Recurring[], month: string): MonthIncome {
  let recordedCents = 0
  for (const tx of transactions) if (tx.type === 'income' && tx.date.startsWith(month)) recordedCents += tx.amountCents

  const monthStart = `${month}-01`
  const nextMonthStart = format(addMonths(parseISO(monthStart), 1), 'yyyy-MM-dd')
  let expectedCents = 0
  for (const item of recurring) {
    if (item.type !== 'income') continue
    // Dates before nextDate have already been added as transactions.
    const from = item.nextDate > monthStart ? item.nextDate : monthStart
    expectedCents += occurrencesBetween(item.startDate ?? item.nextDate, item.frequency, from, nextMonthStart).length * item.amountCents
  }
  return { recordedCents, expectedCents, totalCents: recordedCents + expectedCents }
}

export interface BudgetLine {
  category: Category
  rule: BudgetRule
  /** The limit in cents for this month (worked out from income for % budgets). */
  limitCents: number
  spentCents: number
}

export interface MonthBudgets {
  /** Budgeted categories, in the person's category order. */
  lines: BudgetLine[]
  /** Spending categories with money spent this month but no budget, biggest first. */
  unbudgeted: { category: Category; spentCents: number }[]
  totalLimitCents: number
  /** Spending in budgeted categories with a limit above $0, so it compares with the total limit. */
  totalSpentCents: number
  /** True when any budget is a percentage of income. */
  usesIncome: boolean
}

export function monthBudgets(
  budgets: Budget[],
  categories: Category[],
  transactions: Transaction[],
  month: string,
  incomeCents: number,
): MonthBudgets {
  const rules = effectiveBudgets(budgets, month)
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
    const rule = rules.get(category.id)
    if (rule) {
      const limitCents = rule.kind === 'amount' ? rule.cents : percentOfIncome(incomeCents, rule.percent)
      lines.push({ category, rule, limitCents, spentCents })
    } else if (spentCents > 0) unbudgeted.push({ category, spentCents })
  }
  unbudgeted.sort((a, b) => b.spentCents - a.spentCents)

  return {
    lines,
    unbudgeted,
    totalLimitCents: lines.reduce((sum, l) => sum + l.limitCents, 0),
    // A percentage budget waiting for income ($0 limit) is left out of the total,
    // so its spending doesn't push the whole month "over".
    totalSpentCents: lines.reduce((sum, l) => sum + (l.limitCents > 0 ? l.spentCents : 0), 0),
    usesIncome: lines.some((l) => l.rule.kind === 'percent'),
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
