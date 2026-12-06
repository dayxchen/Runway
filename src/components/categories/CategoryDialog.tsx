import { Check, X } from 'lucide-react'
import { useId, useRef, useState, type FormEvent, type RefObject } from 'react'
import { cn } from '../../lib/cn'
import { FALLBACK_CATEGORY, canDeleteCategory, createCategory, deleteCategory, updateCategory } from '../../lib/storage'
import type { Category, CategoryIconName, CategoryTint, TransactionType } from '../../lib/types'
import { CategoryIcon } from '../CategoryIcon'
import { categoryIconLabels, categoryIcons, tintClasses, tintLabels } from '../categoryStyles'
import { Button } from '../ui/Button'
import { Field } from '../ui/Field'
import { IconButton } from '../ui/IconButton'
import { Modal } from '../ui/Modal'
import { RadioGrid } from '../ui/RadioGrid'

export type CategoryDialogTarget = { mode: 'add'; type: TransactionType } | { mode: 'edit'; category: Category }

interface CategoryDialogProps {
  target: CategoryDialogTarget | null
  /** How many transactions use each category, to explain what deleting does. */
  usage: Map<string, number>
  categories: Category[]
  onClose: () => void
  onSaved: () => void
}

const TINTS = Object.keys(tintClasses) as CategoryTint[]
const ICONS = Object.keys(categoryIcons) as CategoryIconName[]

/** Add or edit a category: name, color and icon. Deleting moves its transactions to Other. */
export function CategoryDialog({ target, usage, categories, onClose, onSaved }: CategoryDialogProps) {
  const titleId = useId()
  const nameRef = useRef<HTMLInputElement>(null)
  return (
    <Modal open={target !== null} onClose={onClose} labelledBy={titleId} initialFocus={nameRef} className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
      {target && (
        <CategoryForm
          key={target.mode === 'edit' ? target.category.id : `add-${target.type}`}
          target={target}
          usage={usage}
          categories={categories}
          titleId={titleId}
          nameRef={nameRef}
          onClose={onClose}
          onSaved={onSaved}
        />
      )}
    </Modal>
  )
}

interface FormProps extends Omit<CategoryDialogProps, 'target'> {
  target: CategoryDialogTarget
  titleId: string
  nameRef: RefObject<HTMLInputElement | null>
}

function CategoryForm({ target, usage, categories, titleId, nameRef, onClose, onSaved }: FormProps) {
  const formId = useId()
  const editing = target.mode === 'edit' ? target.category : undefined
  const type = editing?.type ?? (target.mode === 'add' ? target.type : 'expense')

  const [name, setName] = useState(editing?.name ?? '')
  const [color, setColor] = useState<CategoryTint>(editing?.color ?? 'blue')
  const [icon, setIcon] = useState<CategoryIconName>(editing?.icon ?? (type === 'income' ? 'piggy-bank' : 'sparkles'))
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  // After "Keep it", put focus back on the Delete button rather than losing it.
  const [cameBack, setCameBack] = useState(false)

  async function run(action: () => Promise<unknown>) {
    setBusy(true)
    setError(undefined)
    try {
      await action()
      onSaved()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save. Please try again.")
      setBusy(false)
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!name.trim()) {
      setError('Give the category a name.')
      nameRef.current?.focus()
      return
    }
    void run(() => (editing ? updateCategory({ ...editing, name, color, icon }) : createCategory({ name, color, icon, type })))
  }

  // Deleting asks first, in the same dialog.
  if (editing && confirmingDelete) {
    const count = usage.get(editing.id) ?? 0
    const fallbackName = categories.find((c) => c.id === FALLBACK_CATEGORY[editing.type])?.name ?? 'Other'
    return (
      <div className="flex flex-col gap-5">
        <h2 id={titleId} className="font-display text-heading font-bold">
          Delete {editing.name}?
        </h2>
        <p className="text-body text-muted">
          {count > 0
            ? `Its ${count} ${count === 1 ? 'transaction moves' : 'transactions move'} to ${fallbackName}, and its budget is removed.`
            : 'Nothing uses it yet. Its budget, if any, is removed.'}
        </p>
        {error && <p role="alert" className="text-caption font-medium text-over">{error}</p>}
        <div className="flex flex-col gap-2">
          <Button variant="danger" block loading={busy} onClick={() => void run(() => deleteCategory(editing.id))}>
            Delete {editing.name}
          </Button>
          <Button variant="ghost" block disabled={busy} onClick={() => {
              setConfirmingDelete(false)
              setCameBack(true)
            }}
            autoFocus
          >
            Keep it
          </Button>
        </div>
      </div>
    )
  }

  const preview: Category = { id: 'preview', name: name || 'New', color, icon, type }
  const colorLabelId = `${formId}-color`
  const iconLabelId = `${formId}-icon`

  return (
    <form id={formId} onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
      <div className="flex items-center gap-3">
        <CategoryIcon category={preview} />
        <h2 id={titleId} className="min-w-0 flex-1 truncate font-display text-heading font-bold">
          {editing ? `Edit ${editing.name}` : type === 'income' ? 'New income category' : 'New spending category'}
        </h2>
        <IconButton icon={X} label="Close" onClick={onClose} />
      </div>

      <Field
        ref={nameRef}
        label="Name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={type === 'income' ? 'Side gig' : 'Pets'}
        maxLength={30}
        autoComplete="off"
        autoCapitalize="words"
        enterKeyHint="done"
        error={error}
      />

      <div className="flex flex-col gap-2.5">
        <span id={colorLabelId} className="text-label font-semibold text-muted">
          Color
        </span>
        <RadioGrid
          labelledBy={colorLabelId}
          values={TINTS}
          value={color}
          onChange={setColor}
          optionLabel={(t) => tintLabels[t]}
          renderOption={(t, selected) => (
            <span
              className={cn(
                'flex size-10 items-center justify-center rounded-tile text-ink',
                tintClasses[t],
                // Selected: a ring plus a check, so it isn't shown by color alone.
                selected && 'ring-2 ring-ink ring-offset-2 ring-offset-surface',
              )}
            >
              {selected && <Check aria-hidden className="size-5" strokeWidth={2.5} />}
            </span>
          )}
        />
      </div>

      <div className="flex flex-col gap-2.5">
        <span id={iconLabelId} className="text-label font-semibold text-muted">
          Icon
        </span>
        <RadioGrid
          labelledBy={iconLabelId}
          values={ICONS}
          value={icon}
          onChange={setIcon}
          optionLabel={(i) => categoryIconLabels[i]}
          renderOption={(i, selected) => {
            const Icon = categoryIcons[i]
            return (
              <span
                className={cn(
                  'flex size-10 items-center justify-center rounded-tile text-ink',
                  selected ? 'bg-marigold text-on-marigold' : 'bg-paper hover:bg-line',
                )}
              >
                <Icon aria-hidden className="size-5" />
              </span>
            )
          }}
        />
      </div>

      <div className="flex flex-col gap-2">
        <Button type="submit" block loading={busy}>
          {editing ? 'Save changes' : 'Add category'}
        </Button>
        {editing && canDeleteCategory(editing.id) && (
          <Button variant="danger-ghost" block disabled={busy} autoFocus={cameBack} onClick={() => setConfirmingDelete(true)}>
            Delete category
          </Button>
        )}
      </div>
    </form>
  )
}
