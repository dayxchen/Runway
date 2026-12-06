/*
 * Where data is kept. storage.ts checks the rules, then hands each read or
 * write to one of two backends:
 *   - localBackend: this device's localStorage (signed out)
 *   - remoteBackend: the person's Supabase account (signed in)
 * Both keep the same order and shapes, so screens can't tell the difference.
 */
import type { Budget, Category, Recurring, Settings, Transaction } from './types'

export type BudgetFields = Pick<Budget, 'limitCents' | 'percentOfIncome'>

export interface Backend {
  /** In display order. Seeds the starter categories the first time. */
  listCategories(): Promise<Category[]>
  /** Added at the end of the list. */
  insertCategory(category: Category): Promise<void>
  updateCategory(category: Category): Promise<void>
  /** Moves its transactions and recurring items to `fallbackId`, removes its budgets, then deletes it. */
  deleteCategory(id: string, fallbackId: string): Promise<void>

  /** Newest first; same-day entries latest-added first. */
  listTransactions(): Promise<Transaction[]>
  getTransaction(id: string): Promise<Transaction | null>
  insertTransaction(tx: Transaction): Promise<void>
  /** False if it no longer exists. */
  updateTransaction(tx: Transaction): Promise<boolean>
  deleteTransaction(id: string): Promise<void>

  listBudgets(): Promise<Budget[]>
  /** Adds or replaces the entry for this category and month. */
  putBudget(categoryId: string, month: string, fields: BudgetFields): Promise<void>

  /** Soonest first. */
  listRecurring(): Promise<Recurring[]>
  getRecurring(id: string): Promise<Recurring | null>
  insertRecurring(item: Recurring): Promise<void>
  /** False if it no longer exists. */
  updateRecurring(item: Recurring): Promise<boolean>
  deleteRecurring(id: string): Promise<void>

  getSettings(): Promise<Settings | null>
  saveSettings(settings: Settings): Promise<void>
}
