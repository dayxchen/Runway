import { X } from 'lucide-react'
import { useId, useRef, useState, type FormEvent, type RefObject } from 'react'
import { percentOfIncome, type BudgetRule, type MonthIncome } from '../../lib/budgets'
import { monthName } from '../../lib/dates'
import { formatMoney, parseMoney, sanitizeAmountInput, toAmountInput } from '../../lib/money'
import { setBudget } from '../../lib/storage'
import type { Category } from '../../lib/types'
import { Button } from '../ui/Button'
import { ChipGroup } from '../ui/ChipGroup'
import { Field } from '../ui/Field'
import { IconButton } from '../ui/IconButton'
import { Modal } from '../ui/Modal'
import { SegmentedControl } from '../ui/SegmentedControl'

export type BudgetDialogTarget = { mode: 'add'; categoryId?: string } | { mode: 'edit'; category: Category; rule: BudgetRule }

interface BudgetDialogProps {
  /** What to open, or null when closed. */
  target: BudgetDialogTarget | null
  month: string // "YYYY-MM"
  /** The month's income, for working out percentage budgets. */
  income: MonthIncome
  /** Spending categories that don't have a budget yet (choices when adding). */
  available: Category[]
  onClose: () => void
  onSaved: () => void
}

type Kind = BudgetRule['kind']

const KIND_OPTIONS = [
  { value: 'amount', label: 'Amount' },
  { value: 'percent', label: '% of income' },
] as const

const whole = (cents: number) => formatMoney(cents, { whole: true })

/** Add, change or remove a category's monthly limit: a fixed amount or a share of income. */
export function BudgetDialog({ target, onClose, ...rest }: BudgetDialogProps) {
  const titleId = useId()
  const inputRef = useRef<HTMLInputElement>(null)

  return (
    <Modal open={target !== null} onClose={onClose} labelledBy={titleId} initialFocus={inputRef}>
      {/* Remounted per target, so each opening starts fresh. */}
      {target && (
        <BudgetForm
          key={target.mode === 'edit' ? target.category.id : `add-${target.categoryId ?? ''}`}
          target={target}
          titleId={titleId}
          inputRef={inputRef}
          onClose={onClose}
          {...rest}
        />
      )}
    </Modal>
  )
}

interface FormProps extends Omit<BudgetDialogProps, 'target'> {
  target: BudgetDialogTarget
  titleId: string
  inputRef: RefObject<HTMLInputElement | null>
}

function BudgetForm({ target, month, income, available, titleId, inputRef, onClose, onSaved }: FormProps) {
  const formId = useId()
  const isEdit = target.mode === 'edit'
  const initialRule = isEdit ? target.rule : undefined

  const [categoryId, setCategoryId] = useState(isEdit ? target.category.id : (target.categoryId ?? available[0]?.id ?? ''))
  const [kind, setKind] = useState<Kind>(initialRule?.kind ?? 'amount')
  // Each kind keeps its own text, so switching back and forth loses nothing.
  const [amount, setAmount] = useState(initialRule?.kind === 'amount' ? toAmountInput(initialRule.cents) : '')
  const [percent, setPercent] = useState(initialRule?.kind === 'percent' ? String(initialRule.percent) : '')
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState<'save' | 'remove'>()

  const incomeCents = income.totalCents
  const monthLabel = monthName(month)
  const pct = Number.parseInt(percent, 10)

  function changeKind(next: Kind) {
    setKind(next)
    setError(undefined)
    // Carry the number across: $250 of $2,240 income suggests 11%, and back again.
    const cents = parseMoney(amount)
    if (next === 'percent' && !percent && cents && incomeCents > 0) {
      setPercent(String(Math.min(100, Math.max(1, Math.round((cents * 100) / incomeCents)))))
    }
    if (next === 'amount' && !amount && pct > 0 && incomeCents > 0) {
      setAmount(toAmountInput(Math.max(100, Math.round(percentOfIncome(incomeCents, pct) / 100) * 100)))
    }
  }

  async function run(action: 'save' | 'remove', rule: BudgetRule | null) {
    setBusy(action)
    setError(undefined)
    try {
      await setBudget(categoryId, month, rule)
      onSaved()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save. Please try again.")
      setBusy(undefined)
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (kind === 'amount') {
      const cents = parseMoney(amount)
      if (!cents) {
        setError('Enter a limit above $0.')
        inputRef.current?.focus()
        return
      }
      void run('save', { kind: 'amount', cents })
      return
    }
    if (!(pct >= 1 && pct <= 100)) {
      setError('Enter a percentage from 1 to 100.')
      inputRef.current?.focus()
      return
    }
    void run('save', { kind: 'percent', percent: pct })
  }

  const percentHint =
    incomeCents === 0
      ? `There's no income for ${monthLabel} yet. Once there is, this works itself out.`
      : pct >= 1 && pct <= 100
        ? `That's ${whole(percentOfIncome(incomeCents, pct))} of your ${whole(incomeCents)} income for ${monthLabel}. It moves with your income.`
        : `Your income for ${monthLabel} is ${whole(incomeCents)}${income.expectedCents > 0 ? `, including ${whole(income.expectedCents)} still to come` : ''}.`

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

      <SegmentedControl label="Set the limit as" options={KIND_OPTIONS} value={kind} onChange={changeKind} />

      {kind === 'amount' ? (
        <Field
          key="amount"
          ref={inputRef}
          label="Monthly limit"
          leadingText="$"
          value={amount}
          // Budgets are whole dollars, like the Figma ("$250").
          onChange={(e) => setAmount(sanitizeAmountInput(e.target.value).split('.')[0])}
          placeholder="250"
          inputMode="numeric"
          autoComplete="off"
          enterKeyHint="done"
          hint={`Repeats every month from ${monthLabel} until you change it.`}
          error={error}
        />
      ) : (
        <Field
          key="percent"
          ref={inputRef}
          label="Share of income"
          trailingText="%"
          value={percent}
          onChange={(e) => setPercent(e.target.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 3))}
          placeholder="25"
          inputMode="numeric"
          autoComplete="off"
          enterKeyHint="done"
          hint={percentHint}
          error={error}
        />
      )}
      {/* The hint is only read on focus; this announces the dollar amount as the % changes. */}
      <p aria-live="polite" className="sr-only">
        {kind === 'percent' && pct >= 1 && pct <= 100 && incomeCents > 0 ? `${whole(percentOfIncome(incomeCents, pct))} a month` : ''}
      </p>

      <div className="flex flex-col gap-2">
        <Button type="submit" block loading={busy === 'save'} disabled={busy !== undefined || !categoryId}>
          {categoryName ? `Save ${categoryName} budget` : 'Save budget'}
        </Button>
        {isEdit && (
          <Button variant="danger-ghost" block loading={busy === 'remove'} disabled={busy !== undefined} onClick={() => void run('remove', null)}>
            Remove from {monthLabel} on
          </Button>
        )}
      </div>
    </form>
  )
}
