import { Repeat } from 'lucide-react'
import { Link } from 'react-router'
import { FullScreenLayout } from '../components/layout/FullScreenLayout'
import { MerchantTile } from '../components/MerchantTile'
import { ButtonLink } from '../components/ui/Button'
import { SectionLabel } from '../components/ui/SectionLabel'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States'
import { useLoad } from '../hooks/useLoad'
import { formatShortDate } from '../lib/dates'
import { transactionDomain } from '../lib/merchants'
import { formatMoney } from '../lib/money'
import { syncRecurring } from '../lib/recurring'
import { FREQUENCY_LABELS } from '../lib/schedule'
import { listCategories, listRecurring } from '../lib/storage'
import type { Category, Recurring } from '../lib/types'

// Sync first, so "next" dates have already moved past anything that was due.
const loadRecurring = async () => {
  await syncRecurring()
  return Promise.all([listRecurring(), listCategories()])
}

/** Settings › Recurring: bills and income that repeat. */
export default function RecurringList() {
  const data = useLoad(loadRecurring)

  return (
    <FullScreenLayout
      title="Recurring"
      nav="back"
      footer={
        data.status === 'ready' && data.data[0].length > 0 ? (
          <ButtonLink to="/settings/recurring/new" block>
            Add recurring
          </ButtonLink>
        ) : undefined
      }
    >
      <div className="flex flex-col gap-6 px-5 pt-6 pb-6">
        {data.status === 'loading' && <LoadingState />}
        {data.status === 'error' && <ErrorState body={data.error.message} onRetry={data.reload} />}
        {data.status === 'ready' && <Lists items={data.data[0]} categories={data.data[1]} />}
      </div>
    </FullScreenLayout>
  )
}

function Lists({ items, categories }: { items: Recurring[]; categories: Category[] }) {
  if (items.length === 0) {
    return (
      <EmptyState
        icon={Repeat}
        title="Nothing repeating yet"
        body="Add rent, your phone bill or a paycheck once. We'll add it each time it's due and set money aside for it in Safe to spend."
        action={
          <ButtonLink to="/settings/recurring/new" size="sm">
            Add recurring
          </ButtonLink>
        }
      />
    )
  }

  const byId = new Map(categories.map((c) => [c.id, c]))
  const groups = [
    { id: 'recurring-bills', title: 'Bills', items: items.filter((r) => r.type === 'expense') },
    { id: 'recurring-income', title: 'Income', items: items.filter((r) => r.type === 'income') },
  ].filter((g) => g.items.length > 0)

  return groups.map((group) => (
    <section key={group.id} aria-labelledby={group.id} className="flex flex-col gap-1">
      <SectionLabel id={group.id}>{group.title}</SectionLabel>
      <ul className="flex flex-col">
        {group.items.map((item) => (
          <li key={item.id}>
            <RecurringRow item={item} category={byId.get(item.categoryId)} />
          </li>
        ))}
      </ul>
    </section>
  ))
}

function RecurringRow({ item, category }: { item: Recurring; category?: Category }) {
  const name = item.merchant || category?.name || 'Recurring'
  return (
    <Link
      to={`/settings/recurring/${item.id}`}
      className="-mx-2 flex items-center gap-3 rounded-tile px-2 py-2.5 transition-colors hover:bg-paper/70 active:bg-paper"
    >
      <MerchantTile name={name} tint={category?.color ?? 'neutral'} domain={transactionDomain(item)} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-body font-semibold text-ink">{name}</span>
        <span className="truncate text-caption text-muted">
          {FREQUENCY_LABELS[item.frequency]} · next {formatShortDate(item.nextDate)}
        </span>
      </span>
      <span className={`shrink-0 font-display text-button font-semibold ${item.type === 'income' ? 'text-income' : 'text-ink'}`}>
        {formatMoney(item.type === 'income' ? item.amountCents : -item.amountCents, { plus: true })}
      </span>
    </Link>
  )
}
