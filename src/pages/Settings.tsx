import { CalendarDays, ChevronRight, Download, Palette, Repeat, Shapes, Sparkles, type LucideIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { AccountSetting } from '../components/account/AccountSetting'
import { BankSetting } from '../components/account/BankSetting'
import { Screen } from '../components/layout/Screen'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { IconTile } from '../components/ui/IconTile'
import { LinkRow } from '../components/ui/LinkRow'
import { SectionLabel } from '../components/ui/SectionLabel'
import { SegmentedControl } from '../components/ui/SegmentedControl'
import { Sheet } from '../components/ui/Sheet'
import { ErrorState, LoadingState } from '../components/ui/States'
import { useAuth } from '../hooks/useAccount'
import { useLoad } from '../hooks/useLoad'
import { cn } from '../lib/cn'
import { downloadCsv, transactionsToCsv } from '../lib/csv'
import { formatShortDate, todayISO } from '../lib/dates'
import { nextPayday } from '../lib/safeToSpend'
import { FREQUENCY_LABELS } from '../lib/schedule'
import {
  canTrySampleData,
  clearSampleData,
  getSettings,
  getThemePreference,
  isSampleData,
  listCategories,
  listRecurring,
  listTransactions,
  loadSampleData,
} from '../lib/storage'
import { setTheme } from '../lib/theme'
import type { Category, Recurring, Settings as PaydaySettings, ThemePreference } from '../lib/types'

const loadSettings = () => Promise.all([getSettings(), listRecurring(), listCategories()])

const THEME_OPTIONS = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const

const linkClass = 'font-semibold text-ink underline decoration-line decoration-2 underline-offset-4 hover:decoration-ink'

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <SectionLabel id={id}>{title}</SectionLabel>
      {children}
    </section>
  )
}

function paydayText(settings: PaydaySettings | null): string {
  if (!settings) return "Not set yet. We're using the end of the month."
  return `${FREQUENCY_LABELS[settings.paydayFrequency]} · next on ${formatShortDate(nextPayday(settings, todayISO()).date)}`
}

function recurringText(items: Recurring[]): string {
  if (items.length === 0) return 'Add rent, bills or paychecks'
  const bills = items.filter((r) => r.type === 'expense').length
  const income = items.length - bills
  const parts = [bills > 0 && `${bills} ${bills === 1 ? 'bill' : 'bills'}`, income > 0 && `${income} income`].filter(Boolean)
  return parts.join(', ')
}

function categoriesText(categories: Category[]): string {
  const spending = categories.filter((c) => c.type === 'expense').length
  return `${spending} spending, ${categories.length - spending} income`
}

/** No Figma design: built from the same pieces as the other screens. */
export default function Settings() {
  const data = useLoad(loadSettings)

  return (
    <Screen title="Settings" className="gap-6">
      <Section id="settings-account" title="Account">
        <AccountSetting />
      </Section>

      {data.status === 'loading' && <LoadingState label="Getting your settings…" />}
      {data.status === 'error' && <ErrorState title="Couldn't load your settings" body={data.error.message} onRetry={data.reload} />}

      {data.status === 'ready' && (
        <>
          <Section id="settings-money" title="Money">
            {/* Rows wrapped so the divider is straight, not bent by the rows' rounded corners. */}
            <Sheet divided>
              <div>
                <LinkRow to="/settings/payday" leading={<IconTile icon={CalendarDays} />} title="Payday" description={paydayText(data.data[0])} />
              </div>
              <div>
                <LinkRow to="/settings/recurring" leading={<IconTile icon={Repeat} />} title="Recurring" description={recurringText(data.data[1])} />
              </div>
            </Sheet>
          </Section>

          <Section id="settings-categories" title="Categories">
            <Sheet>
              <LinkRow to="/settings/categories" leading={<IconTile icon={Shapes} />} title="Categories" description={categoriesText(data.data[2])} />
            </Sheet>
          </Section>
        </>
      )}

      <Section id="settings-appearance" title="Appearance">
        <ThemeSetting />
      </Section>

      <Section id="settings-data" title="Your data">
        <Sheet divided>
          <ExportRow />
          <SampleDataRow />
        </Sheet>
      </Section>

      <Section id="settings-bank" title="Bank">
        <BankSetting />
      </Section>

      <Section id="settings-about" title="About">
        <Sheet>
          <LinkRow to="/design" leading={<IconTile icon={Palette} />} title="Design system" description="Colors, type and components" />
        </Sheet>
        {/* Credits for the free services we use (Hunter asks for a link back). */}
        <p className="px-1 text-caption text-muted">
          Company logos by{' '}
          <a href="https://hunter.io/api/logo" target="_blank" rel="noopener" className={linkClass}>
            Hunter
          </a>
          . Exchange rates by{' '}
          <a href="https://frankfurter.dev" target="_blank" rel="noopener" className={linkClass}>
            Frankfurter
          </a>
          .
        </p>
      </Section>
    </Screen>
  )
}

function ThemeSetting() {
  const [theme, setThemeState] = useState<ThemePreference>(getThemePreference)
  return (
    <div className="flex flex-col gap-2">
      {/* On a white card, so the paper track stands out from the paper screen. */}
      <div className="rounded-sheet bg-surface p-1.5">
        <SegmentedControl
          label="Appearance"
          options={THEME_OPTIONS}
          value={theme}
          onChange={(next) => {
            setTheme(next)
            setThemeState(next)
          }}
        />
      </div>
      <p className="px-1 text-caption text-muted">
        {theme === 'system' ? "Matches your phone's light or dark setting." : 'Only changes this device.'}
      </p>
    </div>
  )
}

/** Downloads every transaction as a CSV file for spreadsheets. */
function ExportRow() {
  const [status, setStatus] = useState<{ kind: 'idle' | 'busy' | 'done' | 'error'; message?: string }>({ kind: 'idle' })

  async function handleExport() {
    setStatus({ kind: 'busy' })
    try {
      const [transactions, categories] = await Promise.all([listTransactions(), listCategories()])
      if (transactions.length === 0) {
        setStatus({ kind: 'done', message: 'Nothing to export yet. Add a transaction first.' })
        return
      }
      downloadCsv(`runway-transactions-${todayISO()}.csv`, transactionsToCsv(transactions, categories))
      const n = transactions.length
      setStatus({ kind: 'done', message: `Downloaded ${n} ${n === 1 ? 'transaction' : 'transactions'}.` })
    } catch (error) {
      setStatus({ kind: 'error', message: error instanceof Error ? error.message : "Couldn't export. Please try again." })
    }
  }

  return (
    <div className="flex flex-col">
      <ActionRow
        icon={Download}
        title="Export transactions"
        description="A CSV file for Excel, Numbers or Google Sheets"
        onClick={handleExport}
        disabled={status.kind === 'busy'}
      />
      {/* Announced to screen readers, since a download gives no other feedback. */}
      <p role="status" className={cn(status.message ? 'pb-2.5 text-caption' : 'sr-only', status.kind === 'error' ? 'text-over' : 'text-muted')}>
        {status.message}
      </p>
    </div>
  )
}

interface ActionRowProps {
  icon: LucideIcon
  title: string
  description: string
  onClick: () => void
  disabled?: boolean
  opensDialog?: boolean
}

/** A settings row that does something (rather than going somewhere): styled like LinkRow. */
function ActionRow({ icon, title, description, onClick, disabled, opensDialog }: ActionRowProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-haspopup={opensDialog ? 'dialog' : undefined}
      className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-tile px-2 py-2.5 text-left transition-colors hover:bg-paper/70 active:bg-paper disabled:opacity-60"
    >
      <IconTile icon={icon} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-body font-semibold text-ink">{title}</span>
        <span className="text-caption text-muted">{description}</span>
      </span>
      {!opensDialog && <ChevronRight aria-hidden className="size-5 shrink-0 text-muted" />}
    </button>
  )
}

/**
 * Try the app with sample data (only offered signed out, before anything is
 * saved), or remove it again. Hidden otherwise.
 */
function SampleDataRow() {
  const { account, dataVersion } = useAuth()
  const [confirming, setConfirming] = useState(false)
  const [message, setMessage] = useState('')

  // Re-checked whenever sign-in or the data changes.
  const [state, setState] = useState({ key: '', active: false, canTry: false })
  const key = `${account?.id ?? ''}:${dataVersion}`
  if (state.key !== key) setState({ key, active: isSampleData(), canTry: canTrySampleData() })

  function run(action: () => void, done: string) {
    try {
      action()
      setMessage(done)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Something went wrong. Please try again.')
    }
  }

  if (!state.active && !state.canTry) return null
  return (
    <div className="flex flex-col">
      {/* One row that changes, so focus stays on it when it switches. */}
      <ActionRow
        icon={Sparkles}
        {...(state.active
          ? { title: 'Remove sample data', description: 'Clear the examples and start with your own', onClick: () => setConfirming(true), opensDialog: true }
          : {
              title: 'Try with sample data',
              description: 'Three months of examples to look around with',
              onClick: () => run(loadSampleData, 'Sample data added. Have a look around.'),
            })}
      />
      <p role="status" className={message ? 'pb-2.5 text-caption text-muted' : 'sr-only'}>
        {message}
      </p>
      <ConfirmDialog
        open={confirming}
        title="Remove the sample data?"
        body="This clears the sample data and anything you've added while trying it, from this device."
        confirmLabel="Remove sample data"
        onConfirm={() => {
          setConfirming(false)
          run(clearSampleData, 'Sample data removed.')
        }}
        onCancel={() => setConfirming(false)}
      />
    </div>
  )
}
