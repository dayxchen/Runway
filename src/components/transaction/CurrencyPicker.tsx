import { Check, Search, X } from 'lucide-react'
import { useId, useMemo, useRef, useState, type RefObject } from 'react'
import { useLoad } from '../../hooks/useLoad'
import { cn } from '../../lib/cn'
import { HOME_CURRENCY, currencyName, currencySymbol } from '../../lib/currency'
import { listCurrencies } from '../../lib/exchangeRates'
import { Field } from '../ui/Field'
import { IconButton } from '../ui/IconButton'
import { Modal } from '../ui/Modal'
import { LoadingState } from '../ui/States'

interface CurrencyPickerProps {
  open: boolean
  value: string
  /** Currencies used before, most recent first: offered at the top. */
  recent: string[]
  onSelect: (currency: string) => void
  onClose: () => void
}

const SUGGESTED = [HOME_CURRENCY, 'EUR', 'GBP', 'CAD', 'MXN', 'JPY']
const SUGGESTED_COUNT = 6

function normalize(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
}

/** Pick the currency an amount was paid in. Search by code or name ("yen", "MXN"). */
export function CurrencyPicker({ open, onClose, ...rest }: CurrencyPickerProps) {
  const titleId = useId()
  const searchRef = useRef<HTMLInputElement>(null)

  return (
    <Modal
      open={open}
      onClose={onClose}
      labelledBy={titleId}
      initialFocus={searchRef}
      flush
      // Taller than a confirm dialog: header and search stay put, the list scrolls.
      className="h-[min(640px,calc(100dvh-3rem))] flex-col open:flex"
    >
      <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-3">
        <h2 id={titleId} className="font-display text-heading font-bold">
          Currency
        </h2>
        <IconButton icon={X} label="Close" onClick={onClose} />
      </div>
      {/* Mounted only while open, so the search starts empty each time. */}
      {open && <PickerBody searchRef={searchRef} onClose={onClose} {...rest} />}
    </Modal>
  )
}

function PickerBody({
  value,
  recent,
  onSelect,
  searchRef,
}: Omit<CurrencyPickerProps, 'open'> & { searchRef: RefObject<HTMLInputElement | null> }) {
  const [query, setQuery] = useState('')
  const all = useLoad(listCurrencies)
  const listId = useId()

  const suggested = useMemo(() => [...new Set([HOME_CURRENCY, ...recent, ...SUGGESTED])].slice(0, SUGGESTED_COUNT), [recent])

  const needle = normalize(query.trim())
  const matches = (code: string) => !needle || normalize(`${code} ${currencyName(code)}`).includes(needle)

  const allCodes = all.status === 'ready' ? all.data.codes : []
  const rest = allCodes
    .filter((code) => !suggested.includes(code))
    .sort((a, b) => currencyName(a).localeCompare(currencyName(b)))
  const shownSuggested = suggested.filter(matches)
  const shownRest = rest.filter(matches)
  const noResults = all.status === 'ready' && shownSuggested.length === 0 && shownRest.length === 0

  const option = (code: string) => (
    <li key={code}>
      <CurrencyOption code={code} selected={code === value} onSelect={() => onSelect(code)} />
    </li>
  )

  return (
    <>
      <div className="px-5 pb-2">
        <Field
          ref={searchRef}
          label="Search currencies"
          hideLabel
          icon={Search}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name or code"
          autoComplete="off"
          aria-controls={listId}
          enterKeyHint="search"
        />
      </div>

      <div id={listId} className="flex-1 overflow-y-auto overscroll-contain px-3 pb-4">
        {shownSuggested.length > 0 && (
          <section aria-labelledby={`${listId}-suggested`}>
            <h3 id={`${listId}-suggested`} className="px-2 pt-3 pb-1 text-micro font-semibold tracking-wide text-muted uppercase">
              Suggested
            </h3>
            <ul>{shownSuggested.map(option)}</ul>
          </section>
        )}

        {all.status === 'loading' && <LoadingState label="Getting the full list…" />}
        {all.status === 'ready' && shownRest.length > 0 && (
          <section aria-labelledby={`${listId}-all`}>
            <h3 id={`${listId}-all`} className="px-2 pt-4 pb-1 text-micro font-semibold tracking-wide text-muted uppercase">
              {all.data.partial ? 'More currencies' : 'All currencies'}
            </h3>
            <ul>{shownRest.map(option)}</ul>
          </section>
        )}
        {all.status === 'ready' && all.data.partial && !needle && (
          <p className="px-2 pt-3 text-caption text-muted">We couldn't load every currency right now, so these are the common ones.</p>
        )}

        {noResults && <p className="px-2 pt-6 text-center text-body text-muted">No currency matches “{query.trim()}”.</p>}
        <p aria-live="polite" className="sr-only">
          {needle && all.status === 'ready' ? `${shownSuggested.length + shownRest.length} currencies found` : ''}
        </p>
      </div>
    </>
  )
}

function CurrencyOption({ code, selected, onSelect }: { code: string; selected: boolean; onSelect: () => void }) {
  const symbol = currencySymbol(code)
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-current={selected ? 'true' : undefined}
      className={cn(
        'flex w-full items-center gap-3 rounded-tile px-2 py-2 text-left transition-colors duration-150 hover:bg-paper',
        selected && 'bg-marigold-soft hover:bg-marigold-soft',
      )}
    >
      <span aria-hidden className="flex h-10 w-12 shrink-0 items-center justify-center rounded-tile bg-paper font-display text-label font-bold">
        {code}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-body font-semibold text-ink">{currencyName(code)}</span>
        {symbol !== code && <span className="block text-caption text-muted">{symbol}</span>}
      </span>
      {selected && <Check aria-hidden className="size-5 shrink-0 text-ink" strokeWidth={2.5} />}
    </button>
  )
}
