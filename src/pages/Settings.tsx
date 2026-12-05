import { CalendarDays, Landmark, Palette } from 'lucide-react'
import { CategoryIcon } from '../components/CategoryIcon'
import { Screen } from '../components/layout/Screen'
import { LinkRow } from '../components/ui/LinkRow'
import { SectionLabel } from '../components/ui/SectionLabel'
import { Sheet } from '../components/ui/Sheet'
import { ErrorState, LoadingState } from '../components/ui/States'
import { useLoad } from '../hooks/useLoad'
import { formatShortDate, todayISO } from '../lib/dates'
import { nextPayday } from '../lib/safeToSpend'
import { FREQUENCY_LABELS } from '../lib/schedule'
import { getSettings, listCategories } from '../lib/storage'

/** Leading tile for settings rows that aren't categories. */
function IconTile({ icon: Icon }: { icon: typeof Landmark }) {
  return (
    <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-tile bg-marigold-soft text-ink">
      <Icon className="size-5" />
    </span>
  )
}

function PaydayRow() {
  const settings = useLoad(getSettings)

  if (settings.status === 'loading') return <LoadingState label="Getting your payday…" />
  if (settings.status === 'error') return <ErrorState title="Couldn't load your payday" body={settings.error.message} onRetry={settings.reload} />

  const description = settings.data
    ? `${FREQUENCY_LABELS[settings.data.paydayFrequency]} · next on ${formatShortDate(nextPayday(settings.data, todayISO()).date)}`
    : "Not set yet. We're using the end of the month."
  return <LinkRow to="/settings/payday" leading={<IconTile icon={CalendarDays} />} title="Payday" description={description} />
}

function CategoryList() {
  const categories = useLoad(listCategories)

  if (categories.status === 'loading') return <LoadingState label="Getting your categories…" />
  if (categories.status === 'error') {
    return <ErrorState title="Couldn't load categories" body={categories.error.message} onRetry={categories.reload} />
  }

  return (
    <ul className="flex flex-col">
      {categories.data.map((category) => (
        <li key={category.id} className="flex items-center gap-3 py-2.5">
          <CategoryIcon category={category} />
          <span className="min-w-0 flex-1 truncate text-body font-semibold text-ink">{category.name}</span>
          <span className="text-caption text-muted">{category.type === 'income' ? 'Income' : 'Spending'}</span>
        </li>
      ))}
    </ul>
  )
}

/** No Figma design yet: built from the same pieces as the other screens. */
export default function Settings() {
  return (
    <Screen title="Settings" className="gap-6">
      <section aria-labelledby="settings-money" className="flex flex-col gap-2">
        <SectionLabel id="settings-money">Money</SectionLabel>
        <Sheet>
          <PaydayRow />
        </Sheet>
      </section>

      <section aria-labelledby="settings-bank" className="flex flex-col gap-2">
        <SectionLabel id="settings-bank">Bank</SectionLabel>
        <Sheet>
          <LinkRow to="/connect-bank" leading={<IconTile icon={Landmark} />} title="Connect a bank" description="Bring in transactions automatically" />
        </Sheet>
      </section>

      <section aria-labelledby="settings-categories" className="flex flex-col gap-2">
        <SectionLabel id="settings-categories">Categories</SectionLabel>
        <Sheet>
          <CategoryList />
        </Sheet>
      </section>

      <section aria-labelledby="settings-about" className="flex flex-col gap-2">
        <SectionLabel id="settings-about">About</SectionLabel>
        <Sheet>
          <LinkRow to="/design" leading={<IconTile icon={Palette} />} title="Design system" description="Colors, type and components" />
        </Sheet>
        {/* Credits for the free services we use (Hunter asks for a link back). */}
        <p className="px-1 text-caption text-muted">
          Company logos by{' '}
          <a href="https://hunter.io/api/logo" target="_blank" rel="noopener" className="font-semibold text-ink underline decoration-line decoration-2 underline-offset-4 hover:decoration-ink">
            Hunter
          </a>
          . Exchange rates by{' '}
          <a href="https://frankfurter.dev" target="_blank" rel="noopener" className="font-semibold text-ink underline decoration-line decoration-2 underline-offset-4 hover:decoration-ink">
            Frankfurter
          </a>
          .
        </p>
      </section>
    </Screen>
  )
}
