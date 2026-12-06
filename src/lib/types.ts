/*
 * App data model. All money is stored as integer cents (USD unless noted).
 * Dates are plain "YYYY-MM-DD" strings so they never shift with time zones.
 */

export type TransactionType = 'income' | 'expense'
export type Frequency = 'weekly' | 'biweekly' | 'monthly'

export interface Transaction {
  id: string
  type: TransactionType
  amountCents: number // always positive, in USD; `type` says which direction
  originalAmountCents?: number // in the original currency's minor units
  originalCurrency?: string // ISO 4217, e.g. "EUR"
  exchangeRate?: number // rate used on that date (a rate, not money)
  categoryId: string
  date: string // "YYYY-MM-DD"
  merchant?: string
  merchantDomain?: string // e.g. "starbucks.com", for logos
  note?: string
  recurringId?: string
  source: 'manual' | 'plaid'
  plaidTransactionId?: string
}

/** Soft background tints for categories. Names map to Tailwind tokens (bg-tint-*). */
export type CategoryTint = 'marigold' | 'green' | 'red' | 'blue' | 'violet' | 'teal' | 'neutral'

/** Lucide icons available to categories. Names map to components in CategoryIcon.tsx. */
export type CategoryIconName =
  | 'utensils'
  | 'shopping-cart'
  | 'bus'
  | 'shopping-bag'
  | 'party-popper'
  | 'receipt'
  | 'ellipsis'
  | 'banknote'
  | 'hand-coins'
  // Extra icons for categories people create themselves.
  | 'house'
  | 'car'
  | 'coffee'
  | 'heart-pulse'
  | 'gift'
  | 'plane'
  | 'dumbbell'
  | 'graduation-cap'
  | 'paw-print'
  | 'baby'
  | 'shirt'
  | 'smartphone'
  | 'film'
  | 'piggy-bank'
  | 'briefcase'
  | 'sparkles'

export interface Category {
  id: string
  name: string
  color: CategoryTint
  icon: CategoryIconName
  type: TransactionType
}

/**
 * A monthly limit for one category. A budget repeats: it applies to its
 * month and every later month until a later budget for the same category
 * replaces it.
 *
 * The limit is either a fixed amount (limitCents) or a share of the month's
 * income (percentOfIncome, a whole number from 1 to 100, with limitCents 0).
 * Both empty means "no budget from this month on".
 */
export interface Budget {
  id: string
  categoryId: string
  month: string // "YYYY-MM"
  limitCents: number
  percentOfIncome?: number
}

export interface Recurring {
  id: string
  type: TransactionType
  amountCents: number
  categoryId: string
  merchant?: string
  frequency: Frequency
  nextDate: string // "YYYY-MM-DD": the next time it's due (not yet added)
  /**
   * The date the schedule counts from. Kept so monthly dates don't drift
   * (Jan 31 → Feb 28 → Mar 31). Older items without it count from nextDate.
   */
  startDate?: string
}

export interface Settings {
  paydayFrequency: Frequency
  nextPayday: string // "YYYY-MM-DD"
}

/** A connected bank (Plaid). The access token stays on the server; this is all the app sees. */
export interface BankConnection {
  id: string
  institutionName: string
  lastSyncedAt: string | null
  /** Why the last update failed, if it did. */
  error: string | null
}

/** Light / dark appearance. "system" follows the phone's setting. */
export type ThemePreference = 'system' | 'light' | 'dark'
