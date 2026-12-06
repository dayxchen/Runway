import { Wallet } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ComingUp } from '../components/dashboard/ComingUp'
import { SafeToSpendDetails } from '../components/dashboard/SafeToSpendDetails'
import { SafeToSpendHero } from '../components/dashboard/SafeToSpendHero'
import { SampleDataNotice } from '../components/dashboard/SampleDataNotice'
import { SpendingChart, type SpendingDatum } from '../components/dashboard/SpendingChart'
import { TransactionRow } from '../components/TransactionRow'
import { Button, ButtonLink } from '../components/ui/Button'
import { Sheet } from '../components/ui/Sheet'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States'
import { useLoad } from '../hooks/useLoad'
import { todayISO } from '../lib/dates'
import { syncRecurring } from '../lib/recurring'
import { calculateSafeToSpend, spendingByCategory } from '../lib/safeToSpend'
import { canTrySampleData, getSettings, isSampleData, listCategories, listRecurring, listTransactions, loadSampleData } from '../lib/storage'
import type { Category, Transaction } from '../lib/types'

const RECENT_COUNT = 4
const CHART_CATEGORIES = 5 // the rest fold into "Everything else"

// Opening the app adds any recurring bills or income that came due, then works out the number.
const loadDashboard = async () => {
  await syncRecurring()
  return Promise.all([listTransactions(), listCategories(), listRecurring(), getSettings()])
}

export default function Dashboard() {
  const data = useLoad(loadDashboard)
  const [explaining, setExplaining] = useState(false)
  // Where focus goes after sample data is added or removed (the button pressed disappears).
  const [focusAfter, setFocusAfter] = useState<'notice' | 'empty' | null>(null)
  const [sampleError, setSampleError] = useState<string>()

  const view = useMemo(() => {
    if (data.status !== 'ready') return null
    const [transactions, categories, recurring, settings] = data.data
    const today = todayISO()
    return {
      transactions,
      categoryById: new Map(categories.map((c) => [c.id, c])),
      summary: calculateSafeToSpend({ transactions, recurring, settings, today }),
      month: today.slice(0, 7),
      // Read with the data, so both refresh together when sample data is added or removed.
      sample: isSampleData(),
      canTrySample: transactions.length === 0 && canTrySampleData(),
    }
  }, [data])

  function trySampleData() {
    try {
      loadSampleData()
      setSampleError(undefined)
      setFocusAfter('notice')
    } catch (error) {
      setSampleError(error instanceof Error ? error.message : "Couldn't add the sample data. Please try again.")
    }
  }

  return (
    <>
      <title>Runway</title>
      <SafeToSpendHero summary={view?.summary ?? null} onExplain={() => setExplaining(true)} />

      <div className="flex flex-1 flex-col gap-7 px-5 pt-6 pb-8">
        {data.status === 'loading' && <LoadingState label="Working out your number…" />}
        {data.status === 'error' && (
          <ErrorState title="Couldn't load your numbers" body={data.error.message} onRetry={data.reload} />
        )}
        {view && view.transactions.length === 0 && (
          <EmptyState
            icon={Wallet}
            title="Nothing here yet"
            body={
              view.canTrySample
                ? 'Add your first expense or paycheck. Or look around with sample data first.'
                : 'Add your first expense or paycheck. It only takes a few taps.'
            }
            autoFocus={focusAfter === 'empty'}
            action={
              <>
                <ButtonLink to="/add" size="sm">
                  Add expense
                </ButtonLink>
                {view.canTrySample && (
                  <Button variant="secondary" size="sm" onClick={trySampleData}>
                    Try with sample data
                  </Button>
                )}
              </>
            }
          />
        )}
        {sampleError && (
          <p role="alert" className="text-center text-caption font-medium text-over">
            {sampleError}
          </p>
        )}
        {view && view.transactions.length > 0 && (
          <>
            {view.sample && <SampleDataNotice autoFocus={focusAfter === 'notice'} onCleared={() => setFocusAfter('empty')} />}
            <ComingUp bills={view.summary.bills} categoryById={view.categoryById} />
            <Recent transactions={view.transactions} categoryById={view.categoryById} />
            <SpendingThisMonth transactions={view.transactions} categoryById={view.categoryById} month={view.month} />
          </>
        )}
      </div>

      {view && <SafeToSpendDetails summary={view.summary} open={explaining} onClose={() => setExplaining(false)} />}
    </>
  )
}

interface ListProps {
  transactions: Transaction[]
  categoryById: Map<string, Category>
}

function SectionHeader({ id, title, link }: { id: string; title: string; link?: { to: string; label: string } }) {
  return (
    <div className="flex items-baseline justify-between">
      <h2 id={id} className="font-display text-heading font-semibold text-ink">
        {title}
      </h2>
      {link && (
        <Link to={link.to} className="rounded-tile px-1 text-label font-semibold text-ink underline-offset-2 hover:underline">
          {link.label}
        </Link>
      )}
    </div>
  )
}

function Recent({ transactions, categoryById }: ListProps) {
  return (
    <section aria-labelledby="recent" className="flex flex-col gap-3">
      <SectionHeader id="recent" title="Recent" link={{ to: '/activity', label: 'See all' }} />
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

function SpendingThisMonth({ transactions, categoryById, month }: ListProps & { month: string }) {
  const data = useMemo<SpendingDatum[]>(() => {
    const totals = spendingByCategory(transactions, month)
    const all = totals.reduce((sum, t) => sum + t.cents, 0)
    const top = totals.slice(0, CHART_CATEGORIES).map((t) => ({ name: categoryById.get(t.categoryId)?.name ?? 'Uncategorized', cents: t.cents }))
    const restCents = totals.slice(CHART_CATEGORIES).reduce((sum, t) => sum + t.cents, 0)
    if (restCents > 0) top.push({ name: 'Everything else', cents: restCents })
    return top.map((d) => ({ ...d, percent: Math.round((d.cents * 100) / all) }))
  }, [transactions, categoryById, month])

  return (
    <section aria-labelledby="spending" className="flex flex-col gap-3">
      <SectionHeader id="spending" title="Spending this month" />
      <Sheet className="px-4 py-3.5">
        {data.length === 0 ? (
          <p className="py-2 text-body text-muted">No spending yet this month. Nice.</p>
        ) : (
          <SpendingChart data={data} />
        )}
      </Sheet>
    </section>
  )
}
