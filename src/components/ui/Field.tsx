import type { LucideIcon } from 'lucide-react'
import { useId, type ComponentPropsWithRef } from 'react'
import { cn } from '../../lib/cn'

interface FieldProps extends ComponentPropsWithRef<'input'> {
  label: string
  /** Keep the label for screen readers but hide it visually (e.g. search). */
  hideLabel?: boolean
  icon?: LucideIcon
  /** Short text inside the field, before / after what's typed (e.g. "1 EUR =", "USD"). */
  leadingText?: string
  trailingText?: string
  hint?: string
  error?: string
  /** paper: field on a white screen. surface: field on a paper screen. */
  tone?: 'paper' | 'surface'
}

/**
 * Labelled text input (Figma: Where / Date / Note / Search).
 * Text is 16px rather than Figma's 15px: iOS Safari zooms the page when
 * focusing any input smaller than 16px.
 */
export function Field({ label, hideLabel = false, icon: Icon, leadingText, trailingText, hint, error, tone = 'paper', className, id, ...rest }: FieldProps) {
  const autoId = useId()
  const inputId = id ?? autoId
  const hintId = `${inputId}-hint`
  const errorId = `${inputId}-error`
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(' ') || undefined

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <label htmlFor={inputId} className={cn('text-label font-semibold text-muted', hideLabel && 'sr-only')}>
        {label}
      </label>
      <div
        className={cn(
          'flex items-center gap-2.5 rounded-field px-3.5',
          tone === 'paper' ? 'bg-paper' : 'bg-surface',
          // The wrapper shows the focus ring so the icon sits inside it.
          'has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-ink',
          error && 'outline-2 outline-over',
        )}
      >
        {Icon && <Icon aria-hidden className="size-5 shrink-0 text-muted" />}
        {leadingText && <span className="shrink-0 text-[1rem] leading-5 text-muted">{leadingText}</span>}
        <input
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className="min-w-0 flex-1 bg-transparent py-3.25 text-[1rem] leading-5 text-ink outline-none placeholder:text-muted"
          {...rest}
        />
        {trailingText && <span className="shrink-0 text-[1rem] leading-5 text-muted">{trailingText}</span>}
      </div>
      {hint && !error && (
        <p id={hintId} className="text-caption text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-caption font-medium text-over">
          {error}
        </p>
      )}
    </div>
  )
}
