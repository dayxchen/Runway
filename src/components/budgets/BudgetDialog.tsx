import { X } from 'lucide-react'
import { useId, useRef, useState, type FormEvent, type RefObject } from 'react'
import { monthName } from '../../lib/dates'
import { parseMoney, sanitizeAmountInput, toAmountInput } from '../../lib/money'
import { setBudget } from '../../lib/storage'
import type { Category } from '../../lib/types'
import { Button } from '../ui/Button'
import { ChipGroup } from '../ui/ChipGroup'
import { Field } from '../ui/Field'
import { IconButton } from '../ui/IconButton'
import { Modal } from '../ui/Modal'

export type BudgetDialogTarget =
  | { mode: 'add'; categoryId?: string }
  | { mode: 'edit'; category: Category; limitCents: number }

interface BudgetDialogProps {
  /** What to open, or null when closed. */
  target: BudgetDialogTarget | null
  month: string // "YYYY-MM"
  /** Spending categories that don't have a budget yet (choices when adding). */
  available: Category[]
  onClose: () => void
  onSaved: () => void
}

/** Add, change or remove a category's monthly limit. */
export function BudgetDialog({ target, month, available, onClose, onSaved }: BudgetDialogProps) {
  const titleId = useId()
  const amountRef = useRef<HTMLInputElement>(null)

  return (
    <Modal open={target !== null} onClose={onClose} labelledBy={titleId} initialFocus={amountRef}>
      {/* Remounted per target, so each opening starts fresh. */}
      {target && (
        <BudgetForm
          key={target.mode === 'edit' ? target.category.id : `add-${target.categoryId ?? ''}`}
          target={target}
          month={month}
          available={available}
          titleId={titleId}
          amountRef={amountRef}
          onClose={onClose}
          onSaved={onSaved}
        />
      )}
    </Modal>
  )
}

function BudgetForm({
  target,
  month,
  available,
  titleId,
  amountRef,
  onClose,
  onSaved,
}: Omit<BudgetDialogProps, 'target'> & { target: BudgetDialogTarget; titleId: string; amountRef: RefObject<HTMLInputElement | null> }) {
  const formId = useId()
  const isEdit = target.mode === 'edit'
  const [categoryId, setCategoryId] = useState(isEdit ? target.category.id : (target.categoryId ?? available[0]?.id ?? ''))
  const [amount, setAmount] = useState(isEdit ? toAmountInput(target.limitCents) : '')
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState<'save' | 'remove'>()

  async function run(kind: 'save' | 'remove', limitCents: number) {
    setBusy(kind)
    setError(undefined)
    try {
      await setBudget(categoryId, month, limitCents)
      onSaved()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save. Please try again.")
      setBusy(undefined)
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const cents = parseMoney(amount)
    if (!cents) {
      setError('Enter a limit above $0.')
      amountRef.current?.focus()
      return
    }
    void run('save', cents)
  }

  const categoryName = isEdit ? target.category.name : available.find((c) => c.id === categoryId)?.name
  const labelId = `${formId}-category`

  return (
    <form id={formId} onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3">
        <h2 id={titleId} className="font-display text-heading font-bold">
          {isEdit ? `${target.category.name} budget` : 'New budget'}
        </h2>
        <IconButton icon={X} label="Close" onClick={onClose} />
      </div>

      {!isEdit && (
        <div className="flex flex-col gap-2.5">
          <span id={labelId} className="text-label font-semibold text-muted">
            Category
          </span>
          <ChipGroup labelledBy={labelId} options={available.map((c) => ({ value: c.id, label: c.name }))} value={categoryId} onChange={setCategoryId} />
        </div>
      )}

      <Field
        ref={amountRef}
        label="Monthly limit"
        leadingText="$"
        value={amount}
        // Budgets are whole dollars, like the Figma ("$250").
        onChange={(e) => setAmount(sanitizeAmountInput(e.target.value).split('.')[0])}
        placeholder="250"
        inputMode="numeric"
        autoComplete="off"
        enterKeyHint="done"
        hint={`Repeats every month from ${monthName(month)} until you change it.`}
        error={error}
      />

      <div className="flex flex-col gap-2">
        <Button type="submit" block loading={busy === 'save'} disabled={busy !== undefined || !categoryId}>
          {categoryName ? `Save ${categoryName} budget` : 'Save budget'}
        </Button>
        {isEdit && (
          <Button variant="danger-ghost" block loading={busy === 'remove'} disabled={busy !== undefined} onClick={() => void run('remove', 0)}>
            Remove from {monthName(month)} on
          </Button>
        )}
      </div>
    </form>
  )
}
