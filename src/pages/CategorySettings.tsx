import { ChevronRight, Plus } from 'lucide-react'
import { useState } from 'react'
import { CategoryDialog, type CategoryDialogTarget } from '../components/categories/CategoryDialog'
import { CategoryIcon } from '../components/CategoryIcon'
import { FullScreenLayout } from '../components/layout/FullScreenLayout'
import { SectionLabel } from '../components/ui/SectionLabel'
import { ErrorState, LoadingState } from '../components/ui/States'
import { TextButton } from '../components/ui/TextButton'
import { useLoad } from '../hooks/useLoad'
import { listCategories, listTransactions } from '../lib/storage'
import type { Category, TransactionType } from '../lib/types'

const loadCategories = () => Promise.all([listCategories(), listTransactions()])

const GROUPS: { type: TransactionType; title: string; add: string }[] = [
  { type: 'expense', title: 'Spending', add: 'Add spending category' },
  { type: 'income', title: 'Income', add: 'Add income category' },
]

/** Settings › Categories: rename, recolor, add and delete categories. */
export default function CategorySettings() {
  const data = useLoad(loadCategories)
  const [dialog, setDialog] = useState<CategoryDialogTarget | null>(null)

  let content
  if (data.status === 'loading') content = <LoadingState />
  else if (data.status === 'error') content = <ErrorState body={data.error.message} onRetry={data.reload} />
  else {
    const [categories, transactions] = data.data
    const usage = new Map<string, number>()
    for (const tx of transactions) usage.set(tx.categoryId, (usage.get(tx.categoryId) ?? 0) + 1)

    content = (
      <>
        {GROUPS.map((group) => (
          <section key={group.type} aria-labelledby={`categories-${group.type}`} className="flex flex-col gap-1">
            <SectionLabel id={`categories-${group.type}`}>{group.title}</SectionLabel>
            <ul className="flex flex-col">
              {categories
                .filter((c) => c.type === group.type)
                .map((category) => (
                  <li key={category.id}>
                    <CategoryRow category={category} count={usage.get(category.id) ?? 0} onEdit={() => setDialog({ mode: 'edit', category })} />
                  </li>
                ))}
            </ul>
            <TextButton className="mt-2 self-start text-label" onClick={() => setDialog({ mode: 'add', type: group.type })}>
              <Plus aria-hidden className="size-4" strokeWidth={2.5} />
              {group.add}
            </TextButton>
          </section>
        ))}
        <CategoryDialog target={dialog} usage={usage} categories={categories} onClose={() => setDialog(null)} onSaved={data.refresh} />
      </>
    )
  }

  return (
    <FullScreenLayout title="Categories" nav="back">
      <div className="flex flex-col gap-7 px-5 pt-6 pb-8">{content}</div>
    </FullScreenLayout>
  )
}

function CategoryRow({ category, count, onEdit }: { category: Category; count: number; onEdit: () => void }) {
  return (
    <button
      type="button"
      onClick={onEdit}
      aria-haspopup="dialog"
      className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-tile px-2 py-2.5 text-left transition-colors hover:bg-paper/70 active:bg-paper"
    >
      <CategoryIcon category={category} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-body font-semibold text-ink">{category.name}</span>
        <span className="text-caption text-muted">
          {count === 0 ? 'Not used yet' : `${count} ${count === 1 ? 'transaction' : 'transactions'}`}
        </span>
      </span>
      <ChevronRight aria-hidden className="size-5 shrink-0 text-muted" />
    </button>
  )
}
