/*
 * The only place the app reads or writes data. Components import these
 * functions and never touch localStorage or Supabase directly.
 *
 * Signed out, data lives on this device (localBackend). Signed in, it lives
 * in the person's Supabase account (remoteBackend). The rules below are
 * checked here, the same way for both.
 */
import { currentAccount, reloadAllData } from './auth'
import type { Backend } from './backend'
import type { BudgetRule } from './budgets'
import { FALLBACK_CATEGORY } from './categories'
import { isISODate, todayISO } from './dates'
import { endDemo, isDemoActive, startDemo } from './demo'
import { newId } from './id'
import { LOCAL_KEYS, localBackend, readKey, writeKey } from './localBackend'
import { hasData, localDataSummary } from './moveData'
import { remoteBackend } from './remoteBackend'
import { StorageError } from './storageError'
import type { Category, Frequency, Recurring, Settings, ThemePreference, Transaction } from './types'

export { FALLBACK_CATEGORY } from './categories'
// Bank connections go through our /api functions (the server holds the Plaid tokens).
export { connectBank, createBankLinkToken, disconnectBank, listBankConnections, syncBanks } from './bankApi'
export type { BankSyncResult } from './bankApi'
export { StorageError } from './storageError'

/** Picked on every call, so signing in or out switches straight away. */
function backend(): Backend {
  return currentAccount() ? remoteBackend : localBackend
}

// --- Categories ---

/** Returns the user's categories, seeding the defaults on first use. */
export function listCategories(): Promise<Category[]> {
  return backend().listCategories()
}

const PROTECTED_CATEGORIES = new Set(Object.values(FALLBACK_CATEGORY))

export function canDeleteCategory(id: string): boolean {
  return !PROTECTED_CATEGORIES.has(id)
}

export type CategoryInput = Omit<Category, 'id'>

function assertValidCategory(category: CategoryInput & { id?: string }, all: Category[]): void {
  const name = category.name.trim()
  if (!name) throw new StorageError('Give the category a name.')
  if (name.length > 30) throw new StorageError('Keep the name to 30 characters or fewer.')
  const clash = all.find(
    (c) => c.id !== category.id && c.type === category.type && c.name.trim().toLowerCase() === name.toLowerCase(),
  )
  if (clash) throw new StorageError(`You already have a category called ${clash.name}.`)
}

export async function createCategory(input: CategoryInput): Promise<Category> {
  const all = await listCategories()
  assertValidCategory(input, all)
  const category: Category = { ...input, name: input.name.trim(), id: newId() }
  await backend().insertCategory(category)
  return category
}

/** Updates name, color and icon. The type (spending / income) never changes. */
export async function updateCategory(category: Category): Promise<Category> {
  const all = await listCategories()
  const existing = all.find((c) => c.id === category.id)
  if (!existing) throw new StorageError('This category no longer exists.')
  const updated: Category = { ...category, name: category.name.trim(), type: existing.type }
  assertValidCategory(updated, all)
  await backend().updateCategory(updated)
  return updated
}

/**
 * Deletes a category. Its transactions and recurring items move to "Other"
 * (or "Other income"), and its budgets are removed.
 */
export async function deleteCategory(id: string): Promise<void> {
  const category = (await listCategories()).find((c) => c.id === id)
  if (!category) return
  if (!canDeleteCategory(id)) throw new StorageError(`${category.name} can't be deleted. It's where things go when a category is removed.`)
  await backend().deleteCategory(id, FALLBACK_CATEGORY[category.type])
}

// --- Transactions ---

export type TransactionInput = Omit<Transaction, 'id'>

/** Guards the data rules no matter which screen saves. */
function assertValidTransaction(tx: TransactionInput): void {
  if (!Number.isInteger(tx.amountCents) || tx.amountCents <= 0) {
    throw new StorageError('The amount must be more than $0.')
  }
  if (!isISODate(tx.date)) throw new StorageError("That date doesn't look right.")
  if (!tx.categoryId) throw new StorageError('Pick a category.')
  // A foreign amount must come with everything needed to explain it.
  if (tx.originalCurrency !== undefined || tx.originalAmountCents !== undefined || tx.exchangeRate !== undefined) {
    const complete =
      /^[A-Z]{3}$/.test(tx.originalCurrency ?? '') &&
      Number.isInteger(tx.originalAmountCents) &&
      (tx.originalAmountCents ?? 0) > 0 &&
      Number.isFinite(tx.exchangeRate) &&
      (tx.exchangeRate ?? 0) > 0
    if (!complete) throw new StorageError("The currency conversion is incomplete. Check the amount and rate.")
  }
}

/** Newest first. Same-day entries keep the order they were added (latest on top). */
export function listTransactions(): Promise<Transaction[]> {
  return backend().listTransactions()
}

export function getTransaction(id: string): Promise<Transaction | null> {
  return backend().getTransaction(id)
}

export async function createTransaction(input: TransactionInput): Promise<Transaction> {
  assertValidTransaction(input)
  const tx: Transaction = { ...input, id: newId() }
  await backend().insertTransaction(tx)
  return tx
}

export async function updateTransaction(tx: Transaction): Promise<Transaction> {
  assertValidTransaction(tx)
  if (!(await backend().updateTransaction(tx))) throw new StorageError('This transaction no longer exists.')
  return tx
}

export function deleteTransaction(id: string): Promise<void> {
  return backend().deleteTransaction(id)
}

// --- Budgets ---

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/

/** Every budget entry. Use effectiveBudgets() in lib/budgets.ts to get a month's limits. */
export function listBudgets() {
  return backend().listBudgets()
}

/**
 * Sets a category's limit from `month` on (until a later entry changes it):
 * a fixed amount or a percentage of income. Pass null to remove the budget
 * from that month on.
 */
export async function setBudget(categoryId: string, month: string, rule: BudgetRule | null): Promise<void> {
  if (!MONTH_PATTERN.test(month)) throw new StorageError("That month doesn't look right.")
  if (rule?.kind === 'amount' && (!Number.isInteger(rule.cents) || rule.cents <= 0)) {
    throw new StorageError('The budget must be more than $0.')
  }
  if (rule?.kind === 'percent' && (!Number.isInteger(rule.percent) || rule.percent < 1 || rule.percent > 100)) {
    throw new StorageError('Use a whole percentage from 1 to 100.')
  }

  await backend().putBudget(
    categoryId,
    month,
    rule?.kind === 'amount'
      ? { limitCents: rule.cents }
      : rule?.kind === 'percent'
        ? { limitCents: 0, percentOfIncome: rule.percent }
        : { limitCents: 0 },
  )
}

// --- Recurring bills and income ---

export type RecurringInput = Omit<Recurring, 'id'>

const FREQUENCIES: Frequency[] = ['weekly', 'biweekly', 'monthly']

function assertValidRecurring(item: RecurringInput): void {
  if (!Number.isInteger(item.amountCents) || item.amountCents <= 0) throw new StorageError('The amount must be more than $0.')
  if (!isISODate(item.nextDate)) throw new StorageError("That date doesn't look right.")
  if (item.startDate !== undefined && !isISODate(item.startDate)) throw new StorageError("That date doesn't look right.")
  if (!FREQUENCIES.includes(item.frequency)) throw new StorageError('Pick how often it repeats.')
  if (!item.categoryId) throw new StorageError('Pick a category.')
}

/** Soonest first. */
export function listRecurring(): Promise<Recurring[]> {
  return backend().listRecurring()
}

export function getRecurring(id: string): Promise<Recurring | null> {
  return backend().getRecurring(id)
}

export async function createRecurring(input: RecurringInput): Promise<Recurring> {
  assertValidRecurring(input)
  const item: Recurring = { ...input, id: newId() }
  await backend().insertRecurring(item)
  return item
}

export async function updateRecurring(item: Recurring): Promise<Recurring> {
  assertValidRecurring(item)
  if (!(await backend().updateRecurring(item))) throw new StorageError('This recurring item no longer exists.')
  return item
}

/** Stops it repeating. Transactions it already added stay. */
export function deleteRecurring(id: string): Promise<void> {
  return backend().deleteRecurring(id)
}

// --- Settings ---

/** Null until the person sets their payday. */
export function getSettings(): Promise<Settings | null> {
  return backend().getSettings()
}

export async function saveSettings(settings: Settings): Promise<Settings> {
  if (!isISODate(settings.nextPayday)) throw new StorageError("That payday date doesn't look right.")
  await backend().saveSettings(settings)
  return settings
}

// --- Sample data (this device only) ---
// Never written to an account: it's only offered while signed out.

/** True while signed out and this device is showing sample data. */
export function isSampleData(): boolean {
  return !currentAccount() && isDemoActive()
}

/** Sample data is offered only while signed out with nothing saved, so it can't replace anyone's money. */
export function canTrySampleData(): boolean {
  return !currentAccount() && !isDemoActive() && !hasData(localDataSummary())
}

/** Fills this device with about three months of sample data, then refreshes every screen. */
export function loadSampleData(): void {
  if (!canTrySampleData()) throw new StorageError('Sample data can only be added before you add anything yourself.')
  startDemo(todayISO())
  reloadAllData()
}

/** Removes the sample data (and anything added while trying it), then refreshes every screen. */
export function clearSampleData(): void {
  if (currentAccount()) return // the sample data is on this device, not in the account
  endDemo()
  reloadAllData()
}

// --- Appearance (this device only) ---
// Kept on the device even when signed in: you might want dark mode
// on your phone and light on your laptop. Synchronous so the theme can be
// applied before the first paint.

const THEMES: ThemePreference[] = ['system', 'light', 'dark']

export function getThemePreference(): ThemePreference {
  try {
    const value = readKey<ThemePreference>(LOCAL_KEYS.theme)
    return value && THEMES.includes(value) ? value : 'system'
  } catch {
    return 'system'
  }
}

export function saveThemePreference(theme: ThemePreference): void {
  writeKey(LOCAL_KEYS.theme, theme)
}
