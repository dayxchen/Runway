import type { ReactNode } from 'react'

/** Small muted heading above a Sheet (Figma: Activity day header). */
export function SectionLabel({ children, trailing, id }: { children: ReactNode; trailing?: ReactNode; id?: string }) {
  return (
    <div className="flex items-baseline px-1 text-label text-muted">
      <h2 id={id} className="min-w-0 flex-1 font-semibold">
        {children}
      </h2>
      {trailing && <span className="shrink-0 font-medium">{trailing}</span>}
    </div>
  )
}
