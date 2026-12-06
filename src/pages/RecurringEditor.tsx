import { Repeat } from 'lucide-react'
import { useCallback, useId, useRef, useState, type FormEvent } from 'react'
import { useParams, useSearchParams } from 'react-router'
import { FullScreenLayout } from '../components/layout/FullScreenLayout'
import { AmountInput } from '../components/transaction/AmountInput'
import { Button } from '../components/ui/Button'
import { ChipGroup } from '../components/ui/ChipGroup'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { DateField } from '../components/ui/DateField'
import { Field } from '../components/ui/Field'
import { SegmentedControl } from '../components/ui/SegmentedControl'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States'
import { useGoBack } from '../hooks/useGoBack'
import { useLoad } from '../hooks/useLoad'
import { todayISO } from '../lib/dates'
import { formatMoney, parseMoney, toAmountInput } from '../lib/money'
import { FREQUENCY_LABELS } from '../lib/schedule'
import { createRecurring, deleteRecurring, getRecurring, listCategories, updateRecurring } from '../lib/storage'
import type { Category, Frequency, Recurring, TransactionType } from '../lib/types'

const TYPE_OPTIONS = [
  { value: 'expense', label: 'Bill' },
  { value: 'income', label: 'Income' },
] as const

const FREQUENCY_OPTIONS = (Object.keys(FREQUENCY_LABELS) as Frequency[]).map((value) => ({ value, label: FREQUENCY_LABELS[value] }))

/** /settings/recurring/new (?type=income) and /settings/recurring/:id */
export default function RecurringEditor() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const load = useCallback(() => Promise.all([id ? getRecurring(id) : Promise.resolve(null), listCategories()]), [id])
  const data = useLoad(load)
  const defaultType: TransactionType = params.get('type') === 'income' ? 'income' : 'expense'

  if (data.status === 'ready') {
    const [item, categories] = data.data
    if (id && !item) {
      return (
        <FullScreenLayout title="Recurring" nav="back">
          <EmptyState
            icon={Repeat}
            title="We couldn't find this"
            body="It may have been deleted on another screen."
            className="my-auto"
          />
        </FullScreenLayout>
      )
    }
    return <RecurringForm initial={item ?? undefined} categories={categories} defaultType={defaultType} />
  }

  return (
    <FullScreenLayout title="Recurring" nav="back">
      {data.status === 'loading' ? (
        <LoadingState className="my-auto" />
      ) : (
        <ErrorState body={data.error.message} onRetry={data.reload} className="my-auto" />
      )}
    </FullScreenLayout>
  )
}

interface RecurringFormProps {
  initial?: Recurring
  categories: Category[]
  defaultType: TransactionType
}

function RecurringForm({ initial, categories, defaultType }: RecurringFormProps) {
  const goBack = useGoBack('/settings/recurring')
  const formId = useId()
  const amountRef = useRef<HTMLInputElement>(null)
  const today = todayISO()
  const isEdit = initial !== undefined

  const [type, setType] = useState<TransactionType>(initial?.type ?? defaultType)
  const [amountText, setAmountText] = useState(initial ? toAmountInput(initial.amountCents) : '')
  const [name, setName] = useState(initial?.merchant ?? '')
  const [frequency, setFrequency] = useState<Frequency>(initial?.frequency ?? 'monthly')
  const [nextDate, setNextDate] = useState(initial?.nextDate ?? today)
  const categoriesOfType = categories.filter((c) => c.type === type)
  const [categoryId, setCategoryId] = useState(
    initial?.categoryId ?? categoriesOfType.find((c) => c.id === 'bills' || c.id === 'paycheck')?.id ?? categoriesOfType[0]?.id ?? '',
  )
  const [amountError, setAmountError] = useState<string>()
  const [saveError, setSaveError] = useState<string>()
  const [saving, setSaving] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)

  function changeType(next: TransactionType) {
    setType(next)
    if (categories.find((c) => c.id === categoryId)?.type !== next) {
      const ofType = categories.filter((c) => c.type === next)
      setCategoryId(ofType.find((c) => c.id === (next === 'income' ? 'paycheck' : 'bills'))?.id ?? ofType[0]?.id ?? '')
    }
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

    const fields = { type, amountCents, categoryId, frequency, merchant: name.trim() || undefined, nextDate }
    // A new date or rhythm restarts the schedule from the new date.
    const scheduleChanged = !initial || initial.nextDate !== nextDate || initial.frequency !== frequency
    const startDate = scheduleChanged ? nextDate : (initial.startDate ?? initial.nextDate)

    try {
      if (initial) await updateRecurring({ ...initial, ...fields, startDate })
      else await createRecurring({ ...fields, startDate })
      goBack()
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Couldn't save. Please try again.")
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!initial) return
    setDeleting(true)
    try {
      await deleteRecurring(initial.id)
      goBack()
    } catch (error) {
      setConfirmingDelete(false)
      setDeleting(false)
      setSaveError(error instanceof Error ? error.message : "Couldn't delete. Please try again.")
    }
  }

  const noun = type === 'income' ? 'income' : 'bill'
  const categoryLabelId = `${formId}-category`
  const frequencyLabelId = `${formId}-frequency`
  const displayName = name.trim() || categories.find((c) => c.id === categoryId)?.name || noun

  return (
    <FullScreenLayout
      title={isEdit ? `Edit recurring ${noun}` : `New recurring ${noun}`}
      nav="close"
      footer={
        <>
          {saveError && (
            <p role="alert" className="rounded-field bg-over-soft px-3.5 py-3 text-caption font-medium text-over">
              {saveError}
            </p>
          )}
          <Button type="submit" form={formId} block loading={saving}>
            {isEdit ? 'Save changes' : `Save recurring ${noun}`}
          </Button>
          {isEdit && (
            <Button variant="danger-ghost" block onClick={() => setConfirmingDelete(true)}>
              Stop repeating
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
          currency="USD"
          error={amountError}
          autoFocus={!isEdit}
        />

        <div className="flex flex-col gap-5.5 px-5 pb-6">
          <Field
            label="Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={type === 'income' ? 'Paycheck, side gig (optional)' : 'Rent, phone bill, Netflix (optional)'}
            autoComplete="off"
            autoCapitalize="words"
            enterKeyHint="next"
            maxLength={80}
          />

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
            <span id={frequencyLabelId} className="text-label font-semibold text-muted">
              How often
            </span>
            <ChipGroup labelledBy={frequencyLabelId} options={FREQUENCY_OPTIONS} value={frequency} onChange={setFrequency} />
          </div>

          <DateField
            label={type === 'income' ? 'Next payment' : 'Next due'}
            value={nextDate}
            onChange={setNextDate}
            min={today}
            hint={`We'll add it to Activity on this day, then ${FREQUENCY_LABELS[frequency].toLowerCase()} after that.`}
          />
        </div>
      </form>

      {initial && (
        <ConfirmDialog
          open={confirmingDelete}
          title={`Stop repeating ${displayName}?`}
          body={`${formatMoney(initial.amountCents)} won't be added any more, and it won't count toward Safe to spend. Ones already added stay in Activity.`}
          confirmLabel="Stop repeating"
          busy={deleting}
          onConfirm={handleDelete}
          onCancel={() => setConfirmingDelete(false)}
        />
      )}
    </FullScreenLayout>
  )
}
