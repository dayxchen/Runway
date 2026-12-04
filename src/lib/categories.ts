import type { Category } from './types'

/**
 * Categories every new account starts with. Ids are stable slugs so seeded
 * data, budgets and (later) Plaid category mapping can refer to them.
 * Tints follow the Figma screens where they appear there.
 */
export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'food', name: 'Food', color: 'marigold', icon: 'utensils', type: 'expense' },
  { id: 'groceries', name: 'Groceries', color: 'red', icon: 'shopping-cart', type: 'expense' },
  { id: 'transport', name: 'Transport', color: 'blue', icon: 'bus', type: 'expense' },
  { id: 'shopping', name: 'Shopping', color: 'red', icon: 'shopping-bag', type: 'expense' },
  { id: 'fun', name: 'Fun', color: 'violet', icon: 'party-popper', type: 'expense' },
  { id: 'bills', name: 'Bills', color: 'teal', icon: 'receipt', type: 'expense' },
  { id: 'other', name: 'Other', color: 'neutral', icon: 'ellipsis', type: 'expense' },
  { id: 'paycheck', name: 'Paycheck', color: 'green', icon: 'banknote', type: 'income' },
  { id: 'other-income', name: 'Other income', color: 'green', icon: 'hand-coins', type: 'income' },
]
