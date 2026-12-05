import { formatMoney } from './money'
import type { Category, Transaction } from './types'

/** Expenses are negative, income positive. Use for totals and display. */
export function signedCents(tx: Transaction): number {
  return tx.type === 'expense' ? -tx.amountCents : tx.amountCents
}

/** Row title: the merchant if we have one, otherwise the category name. */
export function transactionTitle(tx: Transaction, category?: Category): string {
  return tx.merchant?.trim() || category?.name || 'Transaction'
}

/**
 * Second line under the title, e.g. "Food", "Food, paid €12.00",
 * "Shopping, from your bank".
 */
export function transactionDetail(tx: Transaction, category?: Category): string {
  // When the title already is the category name (no merchant, or "Paycheck"
  // from Paycheck), say what kind of money it is instead of repeating it.
  const categoryName = category?.name ?? 'Uncategorized'
  const repeatsTitle = transactionTitle(tx, category) === categoryName
  const parts = [repeatsTitle ? (tx.type === 'income' ? 'Income' : 'Expense') : categoryName]
  if (tx.originalCurrency && tx.originalAmountCents !== undefined && tx.originalCurrency !== 'USD') {
    parts.push(`paid ${formatMoney(tx.originalAmountCents, { currency: tx.originalCurrency })}`)
  }
  if (tx.source === 'plaid') parts.push('from your bank')
  return parts.join(', ')
}

export interface KnownMerchant {
  name: string
  categoryId: string
  type: Transaction['type']
  /** Website saved with it last time, for the logo. */
  domain?: string
}

/**
 * Merchants the person has used before, most recent first, keyed by
 * lowercase name. Lets the form suggest names and pre-pick the category.
 */
export function knownMerchants(newestFirst: Transaction[]): Map<string, KnownMerchant> {
  const known = new Map<string, KnownMerchant>()
  for (const tx of newestFirst) {
    const name = tx.merchant?.trim()
    if (!name) continue
    const key = name.toLowerCase()
    if (!known.has(key)) known.set(key, { name, categoryId: tx.categoryId, type: tx.type, domain: tx.merchantDomain })
  }
  return known
}

export interface DayGroup {
  date: string // "YYYY-MM-DD"
  totalCents: number // signed: income minus spending
  transactions: Transaction[]
}

/** Groups a newest-first list by day, keeping the order. */
export function groupByDay(transactions: Transaction[]): DayGroup[] {
  const groups: DayGroup[] = []
  for (const tx of transactions) {
    let group = groups.at(-1)
    if (group?.date !== tx.date) {
      group = { date: tx.date, totalCents: 0, transactions: [] }
      groups.push(group)
    }
    group.transactions.push(tx)
    group.totalCents += signedCents(tx)
  }
  return groups
}

/** Lowercase and strip accents so "cafe" finds "Café Kitsuné". */
function normalize(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
}

/** Search across merchant, note, category name and amount ("6.50", "$6.50", "€12"). */
export function matchesSearch(tx: Transaction, category: Category | undefined, query: string): boolean {
  const needle = normalize(query.trim())
  if (!needle) return true
  const haystack = [
    tx.merchant,
    tx.note,
    category?.name,
    formatMoney(tx.amountCents),
    tx.originalCurrency && tx.originalAmountCents !== undefined
      ? formatMoney(tx.originalAmountCents, { currency: tx.originalCurrency })
      : undefined,
  ]
    .filter(Boolean)
    .join(' ')
  // Also match amounts typed without the currency symbol.
  return normalize(haystack).includes(needle) || normalize(haystack.replace(/[^\d. ]/g, '')).includes(needle)
}
