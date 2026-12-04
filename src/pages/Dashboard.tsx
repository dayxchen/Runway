import { Wallet } from 'lucide-react'
import { useMemo } from 'react'
import { TransactionRow } from '../components/TransactionRow'
import { ButtonLink } from '../components/ui/Button'
import { Sheet } from '../components/ui/Sheet'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States'
import { useLoad } from '../hooks/useLoad'
import { listCategories, listTransactions } from '../lib/storage'
import type { Category, Transaction } from '../lib/types'

const RECENT_COUNT = 4
const loadDashboard = () => Promise.all([listTransactions(), listCategories()])

/**
 * Home. The Safe to spend number, month bar and Coming up arrive in
 * Phase 3; for now the hero is a placeholder and Recent is live.
 */
export default function Dashboard() {
  const data = useLoad(loadDashboard)

  return (
    <>
      <title>Safe to Spend</title>
      <section
        aria-labelledby="safe-to-spend"
        className="rounded-b-hero bg-marigold px-6 pt-[calc(env(safe-area-inset-top)+1.5rem)] pb-7 text-ink"
      >
        <p className="text-button font-semibold">Hi there</p>
        <div className="flex flex-col gap-1 pt-7">
          <h1 id="safe-to-spend" className="text-button font-medium">
            Safe to spend
          </h1>
          <p className="text-body">Add your income and a few expenses, and we'll work out what you can spend until payday.</p>
        </div>
      </section>

      <div className="flex flex-1 flex-col px-5 pt-6 pb-8">
        {data.status === 'loading' && <LoadingState />}
        {data.status === 'error' && <ErrorState body={data.error.message} onRetry={data.reload} />}
        {data.status === 'ready' && <Recent transactions={data.data[0]} categories={data.data[1]} />}
      </div>
    </>
  )
}

function Recent({ transactions, categories }: { transactions: Transaction[]; categories: Category[] }) {
  const categoryById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])

  if (transactions.length === 0) {
    return (
      <EmptyState
        icon={Wallet}
        title="Nothing here yet"
        body="Add your first expense or paycheck. It only takes a few taps."
        action={
          <ButtonLink to="/add" size="sm">
            Add expense
          </ButtonLink>
        }
      />
    )
  }

  return (
    <section aria-labelledby="recent" className="flex flex-col gap-3">
      <h2 id="recent" className="font-display text-heading font-semibold text-ink">
        Recent
      </h2>
      <Sheet as="ul">
        {transactions.slice(0, RECENT_COUNT).map((tx) => (
          <li key={tx.id}>
            <TransactionRow transaction={tx} category={categoryById.get(tx.categoryId)} to={`/transactions/${tx.id}`} />
          </li>
        ))}
      </Sheet>
    </section>
  )
}
