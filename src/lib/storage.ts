/*
 * The only place the app reads or writes data.
 *
 * Every function is async even though localStorage is synchronous, so that
 * swapping this file for Supabase in Phase 7 doesn't change any component.
 * Components import these functions; they never touch localStorage directly.
 */
import { DEFAULT_CATEGORIES } from './categories'
import { isISODate } from './dates'
import { newId } from './id'
import type { BudgetRule } from './budgets'
import type { Budget, Category, Frequency, Recurring, Settings, ThemePreference, Transaction, TransactionType } from './types'

const KEYS = {
  categories: 'sts:categories:v1',
  transactions: 'sts:transactions:v1',
  recurring: 'sts:recurring:v1',
  settings: 'sts:settings:v1',
  budgets: 'sts:budgets:v1',
  theme: 'sts:theme:v1',
} as const

export class StorageError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'StorageError'
  }
}

function read<T>(key: string): T | null {
  let raw: string | null
  try {
    raw = localStorage.getItem(key)
  } catch (cause) {
    // Thrown when storage is blocked, e.g. some private browsing modes.
    throw new StorageError("This browser isn't letting the app save data.", { cause })
  }
  if (raw === null) return null
  try {
    return JSON.parse(raw) as T
  } catch (cause) {
    throw new StorageError('Saved data looks damaged and could not be read.', { cause })
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch (cause) {
    throw new StorageError("Couldn't save. Your device may be out of space.", { cause })
  }
}

// --- Categories ---

function readCategories(): Category[] {
  const stored = read<Category[]>(KEYS.categories)
  if (stored) return stored
  write(KEYS.categories, DEFAULT_CATEGORIES)
  return DEFAULT_CATEGORIES
}

/** Returns the user's categories, seeding the defaults on first use. */
export async function listCategories(): Promise<Category[]> {
  return readCategories()
}

/**
 * Where things go when their category is deleted. These two can't be
 * deleted themselves, so every transaction always has a home.
 */
export const FALLBACK_CATEGORY: Record<TransactionType, string> = { expense: 'other', income: 'other-income' }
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
  const all = readCategories()
  assertValidCategory(input, all)
  const category: Category = { ...input, name: input.name.trim(), id: newId() }
  write(KEYS.categories, [...all, category])
  return category
}

/** Updates name, color and icon. The type (spending / income) never changes. */
export async function updateCategory(category: Category): Promise<Category> {
  const all = readCategories()
  const existing = all.find((c) => c.id === category.id)
  if (!existing) throw new StorageError('This category no longer exists.')
  const updated: Category = { ...category, name: category.name.trim(), type: existing.type }
  assertValidCategory(updated, all)
  write(
    KEYS.categories,
    all.map((c) => (c.id === updated.id ? updated : c)),
  )
  return updated
}

/**
 * Deletes a category. Its transactions and recurring items move to "Other"
 * (or "Other income"), and its budgets are removed.
 */
export async function deleteCategory(id: string): Promise<void> {
  const all = readCategories()
  const category = all.find((c) => c.id === id)
  if (!category) return
  if (!canDeleteCategory(id)) throw new StorageError(`${category.name} can't be deleted. It's where things go when a category is removed.`)
  const fallback = FALLBACK_CATEGORY[category.type]

  write(KEYS.transactions, readTransactions().map((t) => (t.categoryId === id ? { ...t, categoryId: fallback } : t)))
  write(KEYS.recurring, readRecurring().map((r) => (r.categoryId === id ? { ...r, categoryId: fallback } : r)))
  write(KEYS.budgets, readBudgets().filter((b) => b.categoryId !== id))
  write(KEYS.categories, all.filter((c) => c.id !== id))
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

function readTransactions(): Transaction[] {
  return read<Transaction[]>(KEYS.transactions) ?? []
}

/** Newest first. Same-day entries keep the order they were added (latest on top). */
export async function listTransactions(): Promise<Transaction[]> {
  return readTransactions()
    .map((tx, index) => ({ tx, index }))
    .sort((a, b) => b.tx.date.localeCompare(a.tx.date) || b.index - a.index)
    .map(({ tx }) => tx)
}

export async function getTransaction(id: string): Promise<Transaction | null> {
  return readTransactions().find((tx) => tx.id === id) ?? null
}

export async function createTransaction(input: TransactionInput): Promise<Transaction> {
  assertValidTransaction(input)
  const tx: Transaction = { ...input, id: newId() }
  write(KEYS.transactions, [...readTransactions(), tx])
  return tx
}

export async function updateTransaction(tx: Transaction): Promise<Transaction> {
  assertValidTransaction(tx)
  const all = readTransactions()
  if (!all.some((t) => t.id === tx.id)) throw new StorageError('This transaction no longer exists.')
  write(
    KEYS.transactions,
    all.map((t) => (t.id === tx.id ? tx : t)),
  )
  return tx
}

export async function deleteTransaction(id: string): Promise<void> {
  write(
    KEYS.transactions,
    readTransactions().filter((t) => t.id !== id),
  )
}

// --- Budgets ---

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/

function readBudgets(): Budget[] {
  return read<Budget[]>(KEYS.budgets) ?? []
}

/** Every budget entry. Use effectiveBudgets() in lib/budgets.ts to get a month's limits. */
export async function listBudgets(): Promise<Budget[]> {
  return readBudgets()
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

  const fields: Pick<Budget, 'limitCents' | 'percentOfIncome'> =
    rule?.kind === 'amount'
      ? { limitCents: rule.cents }
      : rule?.kind === 'percent'
        ? { limitCents: 0, percentOfIncome: rule.percent }
        : { limitCents: 0 }
  const all = readBudgets()
  const existing = all.find((b) => b.categoryId === categoryId && b.month === month)
  // Built fresh (not spread over the old entry) so a switch from % to $ drops percentOfIncome.
  const entry: Budget = { id: existing?.id ?? newId(), categoryId, month, ...fields }
  write(KEYS.budgets, existing ? all.map((b) => (b === existing ? entry : b)) : [...all, entry])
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

function readRecurring(): Recurring[] {
  return read<Recurring[]>(KEYS.recurring) ?? []
}

/** Soonest first. */
export async function listRecurring(): Promise<Recurring[]> {
  return readRecurring().sort((a, b) => a.nextDate.localeCompare(b.nextDate))
}

export async function getRecurring(id: string): Promise<Recurring | null> {
  return readRecurring().find((r) => r.id === id) ?? null
}

export async function createRecurring(input: RecurringInput): Promise<Recurring> {
  assertValidRecurring(input)
  const item: Recurring = { ...input, id: newId() }
  write(KEYS.recurring, [...readRecurring(), item])
  return item
}

export async function updateRecurring(item: Recurring): Promise<Recurring> {
  assertValidRecurring(item)
  const all = readRecurring()
  if (!all.some((r) => r.id === item.id)) throw new StorageError('This recurring item no longer exists.')
  write(
    KEYS.recurring,
    all.map((r) => (r.id === item.id ? item : r)),
  )
  return item
}

/** Stops it repeating. Transactions it already added stay. */
export async function deleteRecurring(id: string): Promise<void> {
  write(
    KEYS.recurring,
    readRecurring().filter((r) => r.id !== id),
  )
}

// --- Settings ---

/** Null until the person sets their payday. */
export async function getSettings(): Promise<Settings | null> {
  return read<Settings>(KEYS.settings)
}

export async function saveSettings(settings: Settings): Promise<Settings> {
  if (!isISODate(settings.nextPayday)) throw new StorageError("That payday date doesn't look right.")
  write(KEYS.settings, settings)
  return settings
}

// --- Appearance (this device only) ---
// Kept on the device even after accounts arrive: you might want dark mode
// on your phone and light on your laptop. Synchronous so the theme can be
// applied before the first paint.

const THEMES: ThemePreference[] = ['system', 'light', 'dark']

export function getThemePreference(): ThemePreference {
  try {
    const value = read<ThemePreference>(KEYS.theme)
    return value && THEMES.includes(value) ? value : 'system'
  } catch {
    return 'system'
  }
}

export function saveThemePreference(theme: ThemePreference): void {
  write(KEYS.theme, theme)
}
