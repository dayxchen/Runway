import { ChevronLeft, X } from 'lucide-react'
import type { ReactNode } from 'react'
import { useGoBack } from '../../hooks/useGoBack'
import { IconButton } from '../ui/IconButton'

interface FullScreenLayoutProps {
  /** Shown centered in the nav bar (Figma: "Add expense"). Omit when the page has its own heading. */
  title?: string
  /** Document title, when there is no nav title. */
  documentTitle?: string
  /** close = X for tasks (Add expense), back = chevron for drill-ins (Connect bank). */
  nav?: 'close' | 'back'
  /** Pinned to the bottom, above the home indicator (primary actions). */
  footer?: ReactNode
  children: ReactNode
}

/** White full-screen page without the tab bar (Add expense, Connect bank). */
export function FullScreenLayout({ title, documentTitle, nav = 'close', footer, children }: FullScreenLayoutProps) {
  const goBack = useGoBack()

  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-surface pt-[calc(env(safe-area-inset-top)+0.75rem)]">
      <title>{`${title ?? documentTitle ?? 'Safe to Spend'} · Safe to Spend`}</title>
      <header className="flex items-center px-5">
        <IconButton icon={nav === 'close' ? X : ChevronLeft} label={nav === 'close' ? 'Close' : 'Back'} onClick={goBack} />
        {title && <h1 className="min-w-0 flex-1 text-center text-lead leading-[22px] font-semibold text-ink">{title}</h1>}
        {/* Mirrors the button so the title stays centered. */}
        {title && <span aria-hidden className="size-10 shrink-0" />}
      </header>

      <main className="flex flex-1 flex-col">{children}</main>

      {footer && (
        <footer className="sticky bottom-0 flex flex-col gap-2.5 bg-surface px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {footer}
        </footer>
      )}
    </div>
  )
}
