import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

interface ScreenProps {
  /** Large page title (Figma: Activity / Budgets). Also sets the document title. */
  title: string
  /** Hide the visible title when the screen draws its own header (Dashboard hero). */
  hideTitle?: boolean
  /** Optional control on the right of the title, e.g. the month switcher. */
  action?: ReactNode
  children?: ReactNode
  className?: string
}

/** Standard tab screen: safe-area top padding, 20px sides, big title. */
export function Screen({ title, hideTitle = false, action, children, className }: ScreenProps) {
  return (
    <div className={cn('flex flex-1 flex-col gap-4 px-5 pt-[calc(env(safe-area-inset-top)+1.5rem)] pb-8', className)}>
      {/* React 19 hoists <title> into <head>. */}
      <title>{`${title} · Safe to Spend`}</title>
      {!hideTitle && (
        <header className="flex items-center gap-3">
          <h1 className="min-w-0 flex-1 font-display text-title font-bold text-ink">{title}</h1>
          {action}
        </header>
      )}
      {children}
    </div>
  )
}
