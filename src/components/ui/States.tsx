import { LoaderCircle, TriangleAlert, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'
import { Button } from './Button'

interface EmptyStateProps {
  icon: LucideIcon
  title: string
  body?: string
  /** Usually a ButtonLink or Button that resolves the empty state. */
  action?: ReactNode
  className?: string
}

/** Friendly placeholder when there's nothing to show yet. */
export function EmptyState({ icon: Icon, title, body, action, className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center gap-3 px-6 py-10 text-center', className)}>
      <div className="mb-1 flex size-14 items-center justify-center rounded-button bg-marigold-soft">
        <Icon aria-hidden className="size-7 text-ink" />
      </div>
      <h2 className="font-display text-heading font-semibold text-ink">{title}</h2>
      {body && <p className="max-w-72 text-body text-muted">{body}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}

/** Spinner with a short label. Announced politely to screen readers. */
export function LoadingState({ label = 'Loading…', className }: { label?: string; className?: string }) {
  return (
    <div role="status" className={cn('flex items-center justify-center gap-2 py-10 text-body text-muted', className)}>
      <LoaderCircle aria-hidden className="size-5 motion-safe:animate-spin" />
      {label}
    </div>
  )
}

interface ErrorStateProps {
  title?: string
  body?: string
  onRetry?: () => void
  className?: string
}

/** Something went wrong. Says what happened in plain words and offers a retry. */
export function ErrorState({
  title = 'Something went wrong',
  body = "We couldn't load this. Your data is safe. Please try again.",
  onRetry,
  className,
}: ErrorStateProps) {
  return (
    <div role="alert" className={cn('flex flex-col items-center gap-3 px-6 py-10 text-center', className)}>
      <div className="mb-1 flex size-14 items-center justify-center rounded-button bg-over-soft">
        <TriangleAlert aria-hidden className="size-7 text-over" />
      </div>
      <h2 className="font-display text-heading font-semibold text-ink">{title}</h2>
      <p className="max-w-72 text-body text-muted">{body}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry} className="mt-2">
          Try again
        </Button>
      )}
    </div>
  )
}
