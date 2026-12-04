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
