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
