import { Inbox, Landmark, Search, SearchX, Wallet, type LucideIcon } from 'lucide-react'
import { useMemo, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { Screen } from '../components/layout/Screen'
import { TransactionRow } from '../components/TransactionRow'
import { Button, ButtonLink } from '../components/ui/Button'
import { ChipGroup } from '../components/ui/ChipGroup'
import { Field } from '../components/ui/Field'
import { SectionLabel } from '../components/ui/SectionLabel'
import { Sheet } from '../components/ui/Sheet'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States'
import { useLoad } from '../hooks/useLoad'
import { dayLabel } from '../lib/dates'
import { formatMoney } from '../lib/money'
import { syncRecurring } from '../lib/recurring'
import { listCategories, listTransactions } from '../lib/storage'
import { groupByDay, matchesSearch } from '../lib/transactions'
import type { Category, Transaction } from '../lib/types'

type Filter = 'all' | 'spending' | 'income' | 'bank'

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'spending', label: 'Spending' },
  { value: 'income', label: 'Income' },
  { value: 'bank', label: 'From bank' },
] as const

const filterTests: Record<Filter, (tx: Transaction) => boolean> = {
  all: () => true,
  spending: (tx) => tx.type === 'expense',
  income: (tx) => tx.type === 'income',
  bank: (tx) => tx.source === 'plaid',
}

// Recurring bills that came due are added first, so they show up in the list.
const loadActivity = async () => {
  await syncRecurring()
  return Promise.all([listTransactions(), listCategories()])
}

function isFilter(value: string | null): value is Filter {
  return FILTERS.some((f) => f.value === value)
}

/** Empty state for a filter that has nothing in it yet. */
const emptyFilter: Record<Exclude<Filter, 'all'>, { icon: LucideIcon; title: string; body: string; action: ReactNode }> = {
  spending: {
    icon: Wallet,
    title: 'No spending yet',
    body: 'Expenses you add will show up here.',
    action: <ButtonLink to="/add" size="sm">Add expense</ButtonLink>,
  },
  income: {
    icon: Wallet,
    title: 'No income yet',
    body: 'Add a paycheck or any other money coming in.',
    action: <ButtonLink to="/add?type=income" size="sm">Add income</ButtonLink>,
  },
  bank: {
    icon: Landmark,
    title: 'No bank transactions yet',
    body: 'Connect a bank to bring them in automatically.',
    action: <ButtonLink to="/connect-bank" size="sm">Connect a bank</ButtonLink>,
  },
}

export default function Activity() {
  // Search and filter live in the URL so they survive opening a transaction and coming back.
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const rawFilter = params.get('filter')
  const filter: Filter = isFilter(rawFilter) ? rawFilter : 'all'

  function updateParam(key: string, value: string, emptyValue: string) {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (value === emptyValue) next.delete(key)
        else next.set(key, value)
        return next
      },
      { replace: true }, // typing shouldn't fill the back stack
    )
  }

  const data = useLoad(loadActivity)

  return (
    <Screen title="Activity">
      <Field
        label="Search transactions"
        hideLabel
        icon={Search}
        tone="surface"
        type="search"
        placeholder="Search transactions"
        value={query}
        onChange={(e) => updateParam('q', e.target.value, '')}
        enterKeyHint="search"
        autoComplete="off"
      />
      <ChipGroup label="Show" variant="filter" options={FILTERS} value={filter} onChange={(v) => updateParam('filter', v, 'all')} />

      <div className="mt-1 flex flex-col">
        {data.status === 'loading' && <LoadingState label="Getting your transactions…" />}
        {data.status === 'error' && (
          <ErrorState title="Couldn't load your activity" body={data.error.message} onRetry={data.reload} />
        )}
        {data.status === 'ready' && (
          <ActivityList
            transactions={data.data[0]}
            categories={data.data[1]}
            query={query}
            filter={filter}
            onClearSearch={() => updateParam('q', '', '')}
          />
        )}
      </div>
    </Screen>
  )
}

interface ActivityListProps {
  transactions: Transaction[]
  categories: Category[]
  query: string
  filter: Filter
  onClearSearch: () => void
}

function ActivityList({ transactions, categories, query, filter, onClearSearch }: ActivityListProps) {
  const categoryById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])

  const groups = useMemo(() => {
    const visible = transactions.filter(
      (tx) => filterTests[filter](tx) && matchesSearch(tx, categoryById.get(tx.categoryId), query),
    )
    return groupByDay(visible)
  }, [transactions, filter, query, categoryById])

  const count = groups.reduce((n, g) => n + g.transactions.length, 0)

  // Screen readers hear how many results the search or filter left.
  const announcement = (
    <p aria-live="polite" className="sr-only">
      {query || filter !== 'all' ? `${count} ${count === 1 ? 'transaction' : 'transactions'}` : ''}
    </p>
  )

  if (transactions.length === 0) {
    return (
      <EmptyState
        icon={Inbox}
        title="No transactions yet"
        body="Everything you add, or bring in from your bank, shows up here by day."
        action={<ButtonLink to="/add" size="sm">Add expense</ButtonLink>}
      />
    )
  }

  if (count === 0) {
    return (
      <>
        {announcement}
        {query.trim() ? (
          <EmptyState
            icon={SearchX}
            title={`No matches for “${query.trim()}”`}
            body="Try another word, or clear the search."
            action={
              <Button variant="secondary" size="sm" onClick={onClearSearch}>
                Clear search
              </Button>
            }
          />
        ) : (
          filter !== 'all' && <EmptyState {...emptyFilter[filter]} />
        )}
      </>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      {announcement}
      {groups.map((group) => {
        const headingId = `day-${group.date}`
        return (
          <section key={group.date} aria-labelledby={headingId} className="flex flex-col gap-2">
            <SectionLabel id={headingId} trailing={formatMoney(group.totalCents, { plus: true })}>
              {dayLabel(group.date)}
            </SectionLabel>
            <Sheet as="ul">
              {group.transactions.map((tx) => (
                <li key={tx.id}>
                  <TransactionRow transaction={tx} category={categoryById.get(tx.categoryId)} to={`/transactions/${tx.id}`} />
                </li>
              ))}
            </Sheet>
          </section>
        )
      })}
    </div>
  )
}
