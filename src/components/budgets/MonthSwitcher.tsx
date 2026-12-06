import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react'
import { monthName, shiftMonth } from '../../lib/dates'

interface MonthSwitcherProps {
  month: string // "YYYY-MM"
  onChange: (month: string) => void
}

function StepButton({ icon: Icon, label, onClick }: { icon: LucideIcon; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="relative flex size-6 items-center justify-center rounded-full text-ink transition-colors hover:bg-paper after:absolute after:-inset-2.5 after:content-['']"
    >
      <Icon aria-hidden className="size-4.5" strokeWidth={2.5} />
    </button>
  )
}

/** White pill with ‹ December › (Figma: Budgets › Month). */
export function MonthSwitcher({ month, onChange }: MonthSwitcherProps) {
  return (
    <div className="flex shrink-0 items-center gap-0.5 rounded-full bg-surface p-1.5">
      <StepButton icon={ChevronLeft} label="Previous month" onClick={() => onChange(shiftMonth(month, -1))} />
      <p aria-live="polite" className="min-w-[4.5rem] text-center text-label font-semibold whitespace-nowrap text-ink">
        {monthName(month)}
      </p>
      <StepButton icon={ChevronRight} label="Next month" onClick={() => onChange(shiftMonth(month, 1))} />
    </div>
  )
}
