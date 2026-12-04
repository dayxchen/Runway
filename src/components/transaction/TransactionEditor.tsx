import { useId, useMemo, useRef, useState, type FormEvent } from 'react'
import { useGoBack } from '../../hooks/useGoBack'
import { todayISO } from '../../lib/dates'
import { formatMoney, parseMoney, toAmountInput } from '../../lib/money'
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
  const isEdit = initial !== undefined

  const [type, setType] = useState<TransactionType>(initial?.type ?? defaultType)
  const [amountText, setAmountText] = useState(initial ? toAmountInput(initial.amountCents) : '')
  const [merchant, setMerchant] = useState(initial?.merchant ?? '')
  const [date, setDate] = useState(initial?.date ?? todayISO())
  const [note, setNote] = useState(initial?.note ?? '')
  const [amountError, setAmountError] = useState<string>()
  const [saveError, setSaveError] = useState<string>()
  const [saving, setSaving] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const categoriesOfType = categories.filter((c) => c.type === type)
  const [categoryId, setCategoryId] = useState(initial?.categoryId ?? categoriesOfType[0]?.id ?? '')
  const merchants = useMemo(() => knownMerchants(history), [history])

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
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const amountCents = parseMoney(amountText)
    if (!amountCents) {
      setAmountError('Enter an amount above $0.')
      amountRef.current?.focus()
      return
    }
    setAmountError(undefined)
    setSaveError(undefined)
    setSaving(true)

    const fields = {
      type,
      amountCents,
      categoryId,
      date,
      merchant: merchant.trim() || undefined,
      note: note.trim() || undefined,
    }

    try {
      if (initial) {
        const updated: Transaction = { ...initial, ...fields }
        // A changed amount or merchant makes the stored conversion / logo stale.
        if (amountCents !== initial.amountCents) {
          delete updated.originalAmountCents
          delete updated.originalCurrency
          delete updated.exchangeRate
        }
        if (fields.merchant !== initial.merchant) delete updated.merchantDomain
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
            if (amountError && parseMoney(value)) setAmountError(undefined)
          }}
          error={amountError}
          autoFocus={!isEdit}
        />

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
