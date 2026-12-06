import { describe as group, expect, it } from 'vitest'
import { DEFAULT_CATEGORIES } from './categories'
import type { LocalSnapshot } from './localBackend'
import { describe, hasData, planMove, summarize } from './moveData'
import type { Category, Transaction } from './types'

const tx = (id: string, categoryId: string, extra: Partial<Transaction> = {}): Transaction => ({
  id,
  type: 'expense',
  amountCents: 1000,
  categoryId,
  date: '2026-12-01',
  source: 'manual',
  ...extra,
})

const empty: LocalSnapshot = { categories: null, transactions: [], budgets: [], recurring: [], settings: null }

group('summarize / describe', () => {
  it('treats untouched starter categories as nothing to move', () => {
    const s = summarize({ ...empty, categories: DEFAULT_CATEGORIES })
    expect(hasData(s)).toBe(false)
    expect(describe(s)).toBe('nothing')
  })

  it('counts what was added or changed', () => {
    const renamed = DEFAULT_CATEGORIES.map((c) => (c.id === 'food' ? { ...c, name: 'Eating out' } : c))
    const s = summarize({
      categories: renamed,
      transactions: [tx('a', 'food'), tx('b', 'fun')],
      budgets: [
        { id: '1', categoryId: 'food', month: '2026-12', limitCents: 25000 },
        { id: '2', categoryId: 'fun', month: '2026-12', limitCents: 0 }, // a removal, not a budget
      ],
      recurring: [],
      settings: { paydayFrequency: 'monthly', nextPayday: '2027-01-01' },
    })
    expect(s).toEqual({ transactions: 2, recurring: 0, budgets: 1, categories: 1, payday: true })
    expect(describe(s)).toBe('2 transactions, 1 budget, 1 category and your payday')
  })

  it('reads naturally for one thing', () => {
    expect(describe({ transactions: 1, recurring: 0, budgets: 0, categories: 0, payday: false })).toBe('1 transaction')
    expect(describe({ transactions: 1200, recurring: 3, budgets: 0, categories: 0, payday: false })).toBe('1,200 transactions and 3 recurring items')
  })
})

group('planMove', () => {
  const coffee: Category = { id: 'local-coffee', name: 'Coffee', color: 'marigold', icon: 'coffee', type: 'expense' }
  const accountCoffee: Category = { id: 'acct-coffee', name: 'coffee ', color: 'teal', icon: 'coffee', type: 'expense' }
  const gifts: Category = { id: 'local-gifts', name: 'Gifts', color: 'red', icon: 'gift', type: 'expense' }

  it('merges same-name categories into the account and adds new ones', () => {
    const local: LocalSnapshot = {
      ...empty,
      categories: [...DEFAULT_CATEGORIES, coffee, gifts],
      transactions: [tx('a', 'local-coffee'), tx('b', 'local-gifts'), tx('c', 'food')],
      budgets: [{ id: '1', categoryId: 'local-coffee', month: '2026-12', limitCents: 4000 }],
    }
    const plan = planMove(local, [...DEFAULT_CATEGORIES, accountCoffee])
    expect(plan.newCategories.map((c) => c.id)).toEqual(['local-gifts'])
    expect(plan.categoryUpdates).toEqual([])
    expect(plan.transactions.map((t) => t.categoryId)).toEqual(['acct-coffee', 'local-gifts', 'food'])
    expect(plan.budgets).toEqual([{ id: '1', categoryId: 'acct-coffee', month: '2026-12', limitCents: 4000 }])
  })

  it('keeps a renamed starter category when the account still has the original', () => {
    const renamed = { ...DEFAULT_CATEGORIES[0], name: 'Eating out' }
    const plan = planMove({ ...empty, categories: [renamed] }, DEFAULT_CATEGORIES)
    expect(plan.categoryUpdates).toEqual([renamed])
    // ...but not when the account has its own changes.
    const accountRenamed = DEFAULT_CATEGORIES.map((c) => (c.id === 'food' ? { ...c, name: 'Food & drink' } : c))
    expect(planMove({ ...empty, categories: [renamed] }, accountRenamed).categoryUpdates).toEqual([])
  })

  it('sends anything with an unknown category to Other', () => {
    const plan = planMove({ ...empty, transactions: [tx('a', 'deleted-thing'), tx('b', 'gone', { type: 'income' })] }, DEFAULT_CATEGORIES)
    expect(plan.transactions.map((t) => t.categoryId)).toEqual(['other', 'other-income'])
  })

  it('adds each recurring bill once per date', () => {
    const plan = planMove(
      { ...empty, transactions: [tx('a', 'bills', { recurringId: 'r' }), tx('b', 'bills', { recurringId: 'r' }), tx('c', 'bills')] },
      DEFAULT_CATEGORIES,
    )
    expect(plan.transactions.map((t) => t.id)).toEqual(['a', 'c'])
  })
})
