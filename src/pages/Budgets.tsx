import { ChartPie, Plus } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { BudgetDialog, type BudgetDialogTarget } from '../components/budgets/BudgetDialog'
import { MonthSwitcher } from '../components/budgets/MonthSwitcher'
import { BudgetRow } from '../components/BudgetRow'
import { CategoryIcon } from '../components/CategoryIcon'
import { Screen } from '../components/layout/Screen'
import { Button } from '../components/ui/Button'
import { SectionLabel } from '../components/ui/SectionLabel'
import { Sheet } from '../components/ui/Sheet'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States'
import { TextButton } from '../components/ui/TextButton'
import { useLoad } from '../hooks/useLoad'
import { budgetStatus, budgetSummary, monthBudgets } from '../lib/budgets'
import { cn } from '../lib/cn'
import { monthName, todayISO } from '../lib/dates'
import { formatMoney } from '../lib/money'
import { syncRecurring } from '../lib/recurring'
import { listBudgets, listCategories, listTransactions } from '../lib/storage'

const loadBudgets = async () => {
  await syncRecurring()
  return Promise.all([listBudgets(), listCategories(), listTransactions()])
}

const isMonth = (value: string | null): value is string => value !== null && /^\d{4}-(0[1-9]|1[0-2])$/.test(value)

/** Monthly limits per category (Figma: Budgets). The month lives in the URL (?month=2026-11). */
export default function Budgets() {
  const [params, setParams] = useSearchParams()
  const today = todayISO()
  const currentMonth = today.slice(0, 7)
  const monthParam = params.get('month')
  const month = isMonth(monthParam) ? monthParam : currentMonth

  const data = useLoad(loadBudgets)
  const [dialog, setDialog] = useState<BudgetDialogTarget | null>(null)

  // Cheap to work out, so no memo: a few loops over this month's data.
  let view = null
  if (data.status === 'ready') {
    const [budgets, categories, transactions] = data.data
    const result = monthBudgets(budgets, categories, transactions, month)
    const budgeted = new Set(result.lines.map((l) => l.category.id))
    view = { ...result, available: categories.filter((c) => c.type === 'expense' && !budgeted.has(c.id)) }
  }

  const changeMonth = (next: string) => setParams(next === currentMonth ? {} : { month: next }, { replace: true })

  return (
    <Screen title="Budgets" action={<MonthSwitcher month={month} onChange={changeMonth} />}>
      {data.status === 'loading' && <LoadingState label="Getting your budgets…" />}
      {data.status === 'error' && <ErrorState title="Couldn't load your budgets" body={data.error.message} onRetry={data.reload} />}

      {view && view.lines.length === 0 && (
        <EmptyState
          icon={ChartPie}
          title={`No budgets for ${monthName(month)}`}
          body="Set a monthly limit for a category, like $250 for Food. It repeats every month until you change it."
          action={
            <Button size="sm" onClick={() => setDialog({ mode: 'add' })}>
              Set a budget
            </Button>
          }
        />
      )}

      {view && view.lines.length > 0 && (
        <>
          <section aria-label="Total" className="flex flex-col gap-3 pt-2 pb-2">
            <p className="text-lead text-ink">{budgetSummary(month, today, view.totalSpentCents, view.totalLimitCents)}</p>
            <TotalBar spentCents={view.totalSpentCents} limitCents={view.totalLimitCents} />
          </section>

          <Sheet as="ul" divided>
            {view.lines.map((line) => (
              <li key={line.category.id}>
                <BudgetRow
                  name={line.category.name}
                  spentCents={line.spentCents}
                  limitCents={line.limitCents}
                  onEdit={() => setDialog({ mode: 'edit', category: line.category, limitCents: line.limitCents })}
                />
              </li>
            ))}
          </Sheet>

          {view.available.length > 0 && (
            <Button variant="secondary" block onClick={() => setDialog({ mode: 'add' })}>
              <Plus aria-hidden className="size-5" />
              Add a budget
            </Button>
          )}
        </>
      )}

      {view && view.unbudgeted.length > 0 && (
        <section aria-labelledby="not-budgeted" className="flex flex-col gap-2 pt-3">
          <SectionLabel id="not-budgeted">Spent without a budget</SectionLabel>
          <Sheet as="ul" divided>
            {view.unbudgeted.map(({ category, spentCents }) => (
              <li key={category.id} className="flex items-center gap-3 py-3">
                <CategoryIcon category={category} />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-body font-semibold text-ink">{category.name}</span>
                  <span className="text-caption text-muted">{formatMoney(spentCents, { whole: true })} spent</span>
                </span>
                <TextButton
                  label={`Set a budget for ${category.name}`}
                  className="text-label"
                  onClick={() => setDialog({ mode: 'add', categoryId: category.id })}
                >
                  Set budget
                </TextButton>
              </li>
            ))}
          </Sheet>
        </section>
      )}

      {view && (
        <BudgetDialog target={dialog} month={month} available={view.available} onClose={() => setDialog(null)} onSaved={data.refresh} />
      )}
    </Screen>
  )
}

/** The 14px bar under the summary (Figma: Total bar): marigold, red once over. */
function TotalBar({ spentCents, limitCents }: { spentCents: number; limitCents: number }) {
  const { percent, level } = budgetStatus(spentCents, limitCents)
  return (
    // The sentence above says the same thing, so the bar is hidden from screen readers.
    <div aria-hidden className="h-3.5 overflow-hidden rounded-[7px] bg-surface">
      <div
        className={cn('h-full rounded-[7px] motion-safe:transition-[width] motion-safe:duration-300', level === 'over' ? 'bg-over' : 'bg-marigold')}
        style={{ width: `${percent}%` }}
      />
    </div>
  )
}
