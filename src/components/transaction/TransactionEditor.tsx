import { useId, useMemo, useRef, useState, type FormEvent } from 'react'
import { useExchangeRate } from '../../hooks/useExchangeRate'
import { useGoBack } from '../../hooks/useGoBack'
import { HOME_CURRENCY, convertToUsdCents, parseRate } from '../../lib/currency'
import { todayISO } from '../../lib/dates'
import { domainForMerchant, normalizeDomain } from '../../lib/merchants'
import { formatMoney, parseMoney, sanitizeAmountInput, toAmountInput } from '../../lib/money'
import { createTransaction, deleteTransaction, updateTransaction } from '../../lib/storage'
import { knownMerchants, signedCents, transactionTitle } from '../../lib/transactions'
import type { Category, Transaction, TransactionType } from '../../lib/types'
import { FullScreenLayout } from '../layout/FullScreenLayout'
import { Button } from '../ui/Button'
import { ChipGroup } from '../ui/ChipGroup'
import { ConfirmDialog } from '../ui/ConfirmDialog'
import { DateField } from '../ui/DateField'
import { Field } from '../ui/Field'
import { SegmentedControl } from '../ui/SegmentedControl'
import { AmountInput } from './AmountInput'
import { ConversionNote } from './ConversionNote'
import { CurrencyPicker } from './CurrencyPicker'
import { MerchantWebsite } from './MerchantWebsite'

interface TransactionEditorProps {
  categories: Category[]
  /** All transactions, newest first: used for merchant suggestions. */
  history: Transaction[]
  /** The transaction being edited. Omit to add a new one. */
  initial?: Transaction
  /** Starting type for a new transaction. */
  defaultType?: TransactionType
}

const TYPE_OPTIONS = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
] as const

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.'
}

/** Add or edit a transaction (Figma: Add expense). Designed for amount → Save in two taps. */
export function TransactionEditor({ categories, history, initial, defaultType = 'expense' }: TransactionEditorProps) {
  const goBack = useGoBack()
  const formId = useId()
  const amountRef = useRef<HTMLInputElement>(null)
  const websiteRef = useRef<HTMLInputElement>(null)
  const isEdit = initial !== undefined

  const [type, setType] = useState<TransactionType>(initial?.type ?? defaultType)
  // A foreign amount is edited in its own currency; the USD figure follows from the rate.
  const [currency, setCurrency] = useState(initial?.originalCurrency ?? HOME_CURRENCY)
  const [amountText, setAmountText] = useState(() => {
    if (!initial) return ''
    return initial.originalCurrency && initial.originalAmountCents !== undefined
      ? toAmountInput(initial.originalAmountCents, initial.originalCurrency)
      : toAmountInput(initial.amountCents)
  })
  const [merchant, setMerchant] = useState(initial?.merchant ?? '')
  // Website for the logo. Filled in for known merchants until the person types their own.
  const initialSuggestion = domainForMerchant(initial?.merchant)
  const [website, setWebsite] = useState(initial?.merchantDomain ?? initialSuggestion ?? '')
  const [websiteTyped, setWebsiteTyped] = useState(Boolean(initial?.merchantDomain && initial.merchantDomain !== initialSuggestion))
  const [websiteError, setWebsiteError] = useState<string>()
  const [date, setDate] = useState(initial?.date ?? todayISO())
  const [note, setNote] = useState(initial?.note ?? '')
  const [amountError, setAmountError] = useState<string>()
  const [pickingCurrency, setPickingCurrency] = useState(false)
  // Typed exchange rate; null means "use the one we fetched".
  const [manualRate, setManualRate] = useState<string | null>(null)
  const [rateError, setRateError] = useState<string>()
  const [saveError, setSaveError] = useState<string>()
  const [saving, setSaving] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const categoriesOfType = categories.filter((c) => c.type === type)
  const [categoryId, setCategoryId] = useState(initial?.categoryId ?? categoriesOfType[0]?.id ?? '')
  const merchants = useMemo(() => knownMerchants(history), [history])
  const recentCurrencies = useMemo(
    () => [...new Set(history.flatMap((tx) => (tx.originalCurrency ? [tx.originalCurrency] : [])))],
    [history],
  )

  const isForeign = currency !== HOME_CURRENCY
  const rateState = useExchangeRate(
    currency,
    date,
    initial?.originalCurrency && initial.exchangeRate
      ? { currency: initial.originalCurrency, date: initial.date, rate: initial.exchangeRate }
      : undefined,
  )
  const rate = !isForeign
    ? 1
    : manualRate !== null
      ? parseRate(manualRate)
      : rateState.status === 'ready'
        ? rateState.rate
        : null
  const originalMinor = parseMoney(amountText, currency)
  const usdCents = isForeign && originalMinor && rate ? convertToUsdCents(originalMinor, currency, rate) : null

  function changeCurrency(next: string) {
    setPickingCurrency(false)
    if (next === currency) return
    setCurrency(next)
    // Keep the typed number, trimmed to the new currency's decimals (¥ has none).
    const minor = parseMoney(sanitizeAmountInput(amountText, next), next)
    setAmountText(minor ? toAmountInput(minor, next) : '')
    setManualRate(null)
    setRateError(undefined)
  }

  function changeType(next: TransactionType) {
    setType(next)
    // Keep the category only if it belongs to the new type.
    if (categories.find((c) => c.id === categoryId)?.type !== next) {
      setCategoryId(categories.find((c) => c.type === next)?.id ?? '')
    }
  }

  function changeMerchant(value: string) {
    setMerchant(value)
    // Typed or picked a merchant used before? Pre-pick its last category.
    const known = merchants.get(value.trim().toLowerCase())
    if (known && known.type === type) setCategoryId(known.categoryId)
    // ...and its website: the one used last time, or from our list of common shops.
    if (!websiteTyped) setWebsite(known?.domain ?? domainForMerchant(value) ?? '')
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!originalMinor) {
      setAmountError(`Enter an amount above ${formatMoney(0, { currency, whole: true })}.`)
      amountRef.current?.focus()
      return
    }
    setAmountError(undefined)

    if (isForeign && !rate) {
      setRateError(
        rateState.status === 'loading' && manualRate === null
          ? 'Still getting the exchange rate. Try again in a moment.'
          : 'Enter the exchange rate to save this.',
      )
      return
    }
    setRateError(undefined)

    const trimmedMerchant = merchant.trim()
    const domain = trimmedMerchant && website.trim() ? normalizeDomain(website) : undefined
    if (domain === null) {
      setWebsiteError("That doesn't look like a website. Try something like starbucks.com.")
      websiteRef.current?.focus()
      return
    }
    setWebsiteError(undefined)

    const amountCents = isForeign ? usdCents : originalMinor
    if (!amountCents) {
      setAmountError("That's less than 1 cent in US dollars.")
      amountRef.current?.focus()
      return
    }
    setSaveError(undefined)
    setSaving(true)

    const conversion = isForeign && rate ? { originalAmountCents: originalMinor, originalCurrency: currency, exchangeRate: rate } : {}
    const fields = {
      type,
      amountCents,
      ...conversion,
      categoryId,
      date,
      merchant: trimmedMerchant || undefined,
      merchantDomain: domain,
      note: note.trim() || undefined,
    }

    try {
      if (initial) {
        const updated: Transaction = { ...initial, ...fields }
        // Switched back to US dollars: drop the old conversion.
        if (!isForeign) {
          delete updated.originalAmountCents
          delete updated.originalCurrency
          delete updated.exchangeRate
        }
        await updateTransaction(updated)
      } else {
        await createTransaction({ ...fields, source: 'manual' })
      }
      goBack()
    } catch (error) {
      setSaveError(errorMessage(error))
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!initial) return
    setDeleting(true)
    try {
      await deleteTransaction(initial.id)
      goBack()
    } catch (error) {
      setConfirmingDelete(false)
      setDeleting(false)
      setSaveError(errorMessage(error))
    }
  }

  const noun = type === 'income' ? 'income' : 'expense'
  const categoryLabelId = `${formId}-category`

  return (
    <FullScreenLayout
      title={`${isEdit ? 'Edit' : 'Add'} ${noun}`}
      nav="close"
      footer={
        <>
          {saveError && (
            <p role="alert" className="rounded-field bg-over-soft px-3.5 py-3 text-caption font-medium text-over">
              {saveError}
            </p>
          )}
          <Button type="submit" form={formId} block loading={saving}>
            {isEdit ? 'Save changes' : `Save ${noun}`}
          </Button>
          {isEdit && (
            <Button variant="danger-ghost" block onClick={() => setConfirmingDelete(true)}>
              Delete {noun}
            </Button>
          )}
        </>
      }
    >
      <form id={formId} onSubmit={handleSubmit} noValidate className="flex flex-col">
        <div className="px-5 pt-4">
          <SegmentedControl label="Type" options={TYPE_OPTIONS} value={type} onChange={changeType} />
        </div>

        <AmountInput
          inputRef={amountRef}
          value={amountText}
          onChange={(value) => {
            setAmountText(value)
            if (amountError && parseMoney(value, currency)) setAmountError(undefined)
          }}
          currency={currency}
          onCurrencyClick={() => setPickingCurrency(true)}
          error={amountError}
          autoFocus={!isEdit}
        >
          <ConversionNote
            currency={currency}
            rateState={rateState}
            manualRate={manualRate}
            onManualRateChange={(value) => {
              setManualRate(value)
              if (rateError && value && parseRate(value)) setRateError(undefined)
            }}
            usdCents={usdCents}
            rateError={rateError}
          />
        </AmountInput>

        <div className="flex flex-col gap-5.5 px-5 pb-6">
          <div className="flex flex-col gap-2.5">
            <span id={categoryLabelId} className="text-label font-semibold text-muted">
              Category
            </span>
            <ChipGroup
              labelledBy={categoryLabelId}
              options={categoriesOfType.map((c) => ({ value: c.id, label: c.name }))}
              value={categoryId}
              onChange={setCategoryId}
            />
          </div>

          <div className="flex flex-col gap-2.5">
            <Field
              label={type === 'income' ? 'From' : 'Where'}
              value={merchant}
              onChange={(e) => changeMerchant(e.target.value)}
              placeholder={type === 'income' ? 'Who paid you (optional)' : 'Shop or place (optional)'}
              list={`${formId}-merchants`}
              autoComplete="off"
              autoCapitalize="words"
              enterKeyHint="next"
              maxLength={80}
            />
            <MerchantWebsite
              merchant={merchant}
              tint={categories.find((c) => c.id === categoryId)?.color ?? 'neutral'}
              value={website}
              onChange={(value) => {
                setWebsite(value)
                setWebsiteTyped(true)
                if (websiteError && normalizeDomain(value)) setWebsiteError(undefined)
              }}
              error={websiteError}
              inputRef={websiteRef}
            />
          </div>
          <datalist id={`${formId}-merchants`}>
            {[...merchants.values()]
              .filter((m) => m.type === type)
              .slice(0, 50)
              .map((m) => (
                <option key={m.name} value={m.name} />
              ))}
          </datalist>

          <DateField label="Date" value={date} onChange={setDate} />

          <Field
            label="Note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Add a note (optional)"
            enterKeyHint="done"
            maxLength={200}
          />
        </div>
      </form>

      <CurrencyPicker
        open={pickingCurrency}
        value={currency}
        recent={recentCurrencies}
        onSelect={changeCurrency}
        onClose={() => setPickingCurrency(false)}
      />

      {initial && (
        <ConfirmDialog
          open={confirmingDelete}
          title={`Delete this ${noun}?`}
          body={`${transactionTitle(initial, categories.find((c) => c.id === initial.categoryId))}, ${formatMoney(signedCents(initial), { plus: true })}. This can't be undone.`}
          confirmLabel={`Delete ${noun}`}
          busy={deleting}
          onConfirm={handleDelete}
          onCancel={() => setConfirmingDelete(false)}
        />
      )}
    </FullScreenLayout>
  )
}
