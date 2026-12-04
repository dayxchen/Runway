import { Calendar, Inbox, Search } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { BudgetRow } from '../components/BudgetRow'
import { CategoryIcon } from '../components/CategoryIcon'
import { Screen } from '../components/layout/Screen'
import { TransactionRow } from '../components/TransactionRow'
import { Button } from '../components/ui/Button'
import { Chip } from '../components/ui/Chip'
import { Field } from '../components/ui/Field'
import { SectionLabel } from '../components/ui/SectionLabel'
import { Sheet } from '../components/ui/Sheet'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States'
import { DEFAULT_CATEGORIES } from '../lib/categories'
import type { Transaction } from '../lib/types'

/*
 * Living style guide: every token and component with the sample content
 * from the Figma file. Useful for checking the design system in isolation.
 */

const categoryById = new Map(DEFAULT_CATEGORIES.map((c) => [c.id, c]))

const sampleTransactions: Transaction[] = [
  { id: 's1', type: 'expense', amountCents: 650, categoryId: 'food', date: '2026-12-04', merchant: 'Blue Bottle Coffee', source: 'manual' },
  { id: 's2', type: 'income', amountCents: 56000, categoryId: 'paycheck', date: '2026-12-03', merchant: 'Paycheck', source: 'manual' },
  { id: 's3', type: 'expense', amountCents: 4218, categoryId: 'groceries', date: '2026-12-03', merchant: "Trader Joe's", source: 'manual' },
  { id: 's4', type: 'expense', amountCents: 440, categoryId: 'transport', date: '2026-12-04', merchant: 'BART', source: 'manual' },
  { id: 's5', type: 'expense', amountCents: 2399, categoryId: 'shopping', date: '2026-11-30', merchant: 'Target', source: 'plaid' },
  {
    id: 's6',
    type: 'expense',
    amountCents: 1305,
    originalAmountCents: 1200,
    originalCurrency: 'EUR',
    exchangeRate: 1.0875,
    categoryId: 'food',
    date: '2026-11-30',
    merchant: 'Café Kitsuné',
    source: 'manual',
  },
]

const colorTokens = ['paper', 'surface', 'ink', 'muted', 'line', 'marigold', 'marigold-soft', 'income', 'over', 'over-soft'] as const

// Literal class names so Tailwind generates them.
const swatchClass: Record<(typeof colorTokens)[number], string> = {
  paper: 'bg-paper',
  surface: 'bg-surface',
  ink: 'bg-ink',
  muted: 'bg-muted',
  line: 'bg-line',
  marigold: 'bg-marigold',
  'marigold-soft': 'bg-marigold-soft',
  income: 'bg-income',
  over: 'bg-over',
  'over-soft': 'bg-over-soft',
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = `ds-${title.toLowerCase().replace(/\s+/g, '-')}`
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <SectionLabel id={id}>{title}</SectionLabel>
      {children}
    </section>
  )
}

export default function DesignSystem() {
  const [category, setCategory] = useState('food')
  const [filter, setFilter] = useState('All')

  return (
    <Screen title="Design system" className="gap-7">
      <Section title="Colors">
        <Sheet className="grid grid-cols-2 gap-3 p-4">
          {colorTokens.map((token) => (
            <div key={token} className="flex items-center gap-2.5">
              <span className={`size-8 shrink-0 rounded-tile border border-line ${swatchClass[token]}`} />
              <span className="text-caption font-medium text-ink">{token}</span>
            </div>
          ))}
        </Sheet>
      </Section>

      <Section title="Type">
        <Sheet className="gap-2 p-4">
          <p className="font-display text-hero font-bold">$284</p>
          <p className="font-display text-display font-bold">$6.50</p>
          <p className="font-display text-title font-bold">Activity</p>
          <p className="font-display text-heading font-semibold">Coming up</p>
          <p className="text-lead">You've used $516 of your $900 budget.</p>
          <p className="text-body font-semibold">Blue Bottle Coffee</p>
          <p className="text-caption text-muted">Food, paid €12.00</p>
        </Sheet>
      </Section>

      <Section title="Buttons">
        <Sheet className="gap-2.5 p-4">
          <Button block>Save expense</Button>
          <Button block variant="ghost">
            Not now
          </Button>
          <Button block variant="secondary">
            Secondary
          </Button>
          <Button block variant="danger-ghost">
            Delete expense
          </Button>
          <Button block variant="danger">
            Yes, delete it
          </Button>
          <Button block loading>
            Saving…
          </Button>
          <div className="flex gap-2">
            <Button size="sm">Small</Button>
            <Button size="sm" variant="secondary">
              Small secondary
            </Button>
          </div>
        </Sheet>
      </Section>

      <Section title="Chips">
        <Sheet className="gap-4 p-4">
          <div role="radiogroup" aria-label="Category" className="flex flex-wrap gap-2">
            {DEFAULT_CATEGORIES.filter((c) => c.type === 'expense').map((c) => (
              <Chip key={c.id} role="radio" selected={category === c.id} onClick={() => setCategory(c.id)}>
                {c.name}
              </Chip>
            ))}
          </div>
        </Sheet>
        <div className="flex gap-2 overflow-x-auto pt-1 pb-1">
          {['All', 'Spending', 'Income', 'From bank'].map((name) => (
            <Chip key={name} variant="filter" selected={filter === name} onClick={() => setFilter(name)}>
              {name}
            </Chip>
          ))}
        </div>
      </Section>

      <Section title="Fields">
        <Field label="Search transactions" hideLabel icon={Search} tone="surface" placeholder="Search transactions" type="search" />
        <Sheet className="gap-5.5 p-4">
          <Field label="Where" defaultValue="Blue Bottle Coffee" />
          <Field label="Date" icon={Calendar} defaultValue="Today, Fri, Dec 4" />
          <Field label="Note" placeholder="Add a note (optional)" />
          <Field label="Amount" defaultValue="12.345" error="Use up to two decimal places, like 12.34." />
        </Sheet>
      </Section>

      <Section title="Transaction rows">
        <Sheet as="ul">
          {sampleTransactions.map((tx) => (
            <li key={tx.id}>
              <TransactionRow transaction={tx} category={categoryById.get(tx.categoryId)} />
            </li>
          ))}
        </Sheet>
      </Section>

      <Section title="Budget rows">
        <Sheet divided className="px-4.5 py-1.5">
          <BudgetRow name="Food" spentCents={18200} limitCents={25000} />
          <BudgetRow name="Transport" spentCents={6400} limitCents={8000} />
          <BudgetRow name="Fun" spentCents={9600} limitCents={8000} />
          <BudgetRow name="Shopping" spentCents={4000} limitCents={12000} />
        </Sheet>
      </Section>

      <Section title="Category icons">
        <Sheet className="flex-row flex-wrap gap-3 p-4">
          {DEFAULT_CATEGORIES.map((c) => (
            <span key={c.id} title={c.name}>
              <CategoryIcon category={c} />
            </span>
          ))}
        </Sheet>
      </Section>

      <Section title="States">
        <Sheet>
          <EmptyState icon={Inbox} title="No transactions yet" body="Everything you add shows up here by day." />
        </Sheet>
        <Sheet>
          <LoadingState label="Getting your transactions…" />
        </Sheet>
        <Sheet>
          <ErrorState onRetry={() => {}} />
        </Sheet>
      </Section>
    </Screen>
  )
}
