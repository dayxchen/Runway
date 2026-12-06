/*
 * Converts between the app's objects (camelCase, optional fields left out)
 * and database rows (snake_case, empty fields as null). Pure functions, so
 * they're easy to test. See supabase/schema.sql for the tables.
 */
import { StorageError } from './storageError'
import type { Budget, Category, CategoryIconName, CategoryTint, Frequency, Recurring, Settings, Transaction, TransactionType } from './types'

export interface CategoryRow {
  id: string
  name: string
  color: string
  icon: string
  type: string
}

export interface TransactionRow {
  id: string
  type: string
  amount_cents: number
  original_amount_cents: number | null
  original_currency: string | null
  exchange_rate: number | string | null // numeric may arrive as a string
  category_id: string
  date: string
  merchant: string | null
  merchant_domain: string | null
  note: string | null
  recurring_id: string | null
  source: string
  plaid_transaction_id: string | null
}

export interface BudgetRow {
  category_id: string
  month: string
  limit_cents: number
  percent_of_income: number | null
}

export interface RecurringRow {
  id: string
  type: string
  amount_cents: number
  category_id: string
  merchant: string | null
  frequency: string
  next_date: string
  start_date: string | null
}

export interface SettingsRow {
  payday_frequency: string
  next_payday: string
}

/** Drops null and undefined values, so absent fields stay absent like in local data. */
function compact<T extends object>(value: Record<string, unknown>): T {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== null && v !== undefined)) as T
}

// bigint columns are plain JSON numbers, but be safe if one arrives as a string.
const num = (value: number | string) => (typeof value === 'number' ? value : Number(value))
const numOrNull = (value: number | string | null) => (value === null ? null : num(value))

export const categoryToRow = (c: Category): CategoryRow => ({ id: c.id, name: c.name, color: c.color, icon: c.icon, type: c.type })

export const categoryFromRow = (r: CategoryRow): Category => ({
  id: r.id,
  name: r.name,
  color: r.color as CategoryTint,
  icon: r.icon as CategoryIconName,
  type: r.type as TransactionType,
})

/** Every column, with null for anything missing, so an update also clears removed fields. */
export const transactionToRow = (t: Transaction): TransactionRow => ({
  id: t.id,
  type: t.type,
  amount_cents: t.amountCents,
  original_amount_cents: t.originalAmountCents ?? null,
  original_currency: t.originalCurrency ?? null,
  exchange_rate: t.exchangeRate ?? null,
  category_id: t.categoryId,
  date: t.date,
  merchant: t.merchant ?? null,
  merchant_domain: t.merchantDomain ?? null,
  note: t.note ?? null,
  recurring_id: t.recurringId ?? null,
  source: t.source,
  plaid_transaction_id: t.plaidTransactionId ?? null,
})

export const transactionFromRow = (r: TransactionRow): Transaction =>
  compact<Transaction>({
    id: r.id,
    type: r.type,
    amountCents: num(r.amount_cents),
    originalAmountCents: numOrNull(r.original_amount_cents),
    originalCurrency: r.original_currency,
    exchangeRate: numOrNull(r.exchange_rate),
    categoryId: r.category_id,
    date: r.date,
    merchant: r.merchant,
    merchantDomain: r.merchant_domain,
    note: r.note,
    recurringId: r.recurring_id,
    source: r.source,
    plaidTransactionId: r.plaid_transaction_id,
  })

/** Budgets are keyed by category and month in the database, so that pair is the id. */
export const budgetFromRow = (r: BudgetRow): Budget =>
  compact<Budget>({
    id: `${r.category_id}:${r.month}`,
    categoryId: r.category_id,
    month: r.month,
    limitCents: num(r.limit_cents),
    percentOfIncome: r.percent_of_income,
  })

export const budgetToRow = (b: Omit<Budget, 'id'>): BudgetRow => ({
  category_id: b.categoryId,
  month: b.month,
  limit_cents: b.limitCents,
  percent_of_income: b.percentOfIncome ?? null,
})

export const recurringToRow = (r: Recurring): RecurringRow => ({
  id: r.id,
  type: r.type,
  amount_cents: r.amountCents,
  category_id: r.categoryId,
  merchant: r.merchant ?? null,
  frequency: r.frequency,
  next_date: r.nextDate,
  start_date: r.startDate ?? null,
})

export const recurringFromRow = (r: RecurringRow): Recurring =>
  compact<Recurring>({
    id: r.id,
    type: r.type,
    amountCents: num(r.amount_cents),
    categoryId: r.category_id,
    merchant: r.merchant,
    frequency: r.frequency,
    nextDate: r.next_date,
    startDate: r.start_date,
  })

export const settingsToRow = (s: Settings): SettingsRow => ({ payday_frequency: s.paydayFrequency, next_payday: s.nextPayday })

export const settingsFromRow = (r: SettingsRow): Settings => ({
  paydayFrequency: r.payday_frequency as Frequency,
  nextPayday: r.next_payday,
})

/** The parts of a Supabase (PostgREST) error we look at. */
export interface DbErrorLike {
  code?: string
  message?: string
}

const SETUP_HINT = "Your account's database isn't set up yet. Run supabase/schema.sql in your Supabase project (see the README)."

/** Turns a database error into a sentence for people, keeping the original as the cause. */
export function friendlyDbError(error: DbErrorLike, action: 'load' | 'save'): StorageError {
  const code = error.code ?? ''
  const message = error.message ?? ''
  let text = action === 'load' ? "Couldn't load your data. Please try again." : "Couldn't save to your account. Please try again."

  if (!code && /fetch|network|load failed/i.test(message)) {
    text = "Couldn't reach your account. Check your connection and try again."
  } else if (code.startsWith('PGRST30')) {
    text = 'Your sign-in has expired. Sign in again from Settings.'
  } else if (code === '42P01' || code === 'PGRST205' || code === 'PGRST202' || code === '42883') {
    text = SETUP_HINT
  } else if (code === '42501') {
    text = message.includes('row-level security')
      ? "Your account isn't allowed to change this. Try signing out and back in."
      : SETUP_HINT
  } else if (code === '23503') {
    text = 'That category no longer exists. Pick another one.'
  } else if (code === '23505') {
    text = 'This has already been saved.'
  } else if (code === '23514' || code === '22P02' || code === '22007' || code === '22008') {
    text = "Some of this wasn't accepted. Check the amount and date, then try again."
  } else if (code === 'P0001' && message) {
    text = message // raised by our own database function with a readable message
  }
  return new StorageError(text, { cause: error })
}
