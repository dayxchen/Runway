import { ChartPie, House, List, Plus, SlidersHorizontal, type LucideIcon } from 'lucide-react'
import { Link, NavLink } from 'react-router'
import { cn } from '../lib/cn'

interface Tab {
  to: string
  label: string
  icon: LucideIcon
}

const leftTabs: Tab[] = [
  { to: '/', label: 'Home', icon: House },
  { to: '/activity', label: 'Activity', icon: List },
]

const rightTabs: Tab[] = [
  { to: '/budgets', label: 'Budgets', icon: ChartPie },
  { to: '/settings', label: 'Settings', icon: SlidersHorizontal },
]

function TabLink({ to, label, icon: Icon }: Tab) {
  return (
    <li className="flex flex-1">
      <NavLink
        to={to}
        end={to === '/'} // "/" would otherwise match every route
        className={({ isActive }) =>
          cn(
            'flex flex-1 flex-col items-center gap-1 rounded-tile pt-1 pb-1.5 text-tab transition-colors',
            isActive ? 'font-semibold text-ink' : 'font-medium text-muted hover:text-ink',
          )
        }
      >
        <Icon aria-hidden className="size-6" />
        {label}
      </NavLink>
    </li>
  )
}

/** Bottom navigation with the round Add button in the middle (Figma: Tab bar). */
export function TabBar({ className }: { className?: string }) {
  return (
    <nav
      aria-label="Main"
      className={cn(
        'border-t border-line bg-surface px-2 pt-2.5',
        // Clear the iPhone home indicator; keep a little space elsewhere.
        'pb-[max(0.75rem,env(safe-area-inset-bottom))]',
        className,
      )}
    >
      <ul className="flex items-start">
        {leftTabs.map((tab) => (
          <TabLink key={tab.to} {...tab} />
        ))}
        <li className="flex flex-1 justify-center">
          <Link
            to="/add"
            aria-label="Add a transaction"
            className="flex size-13 items-center justify-center rounded-full bg-ink text-surface transition-[background-color,scale] duration-150 hover:bg-ink/90 motion-safe:active:scale-95"
          >
            <Plus aria-hidden className="size-6" />
          </Link>
        </li>
        {rightTabs.map((tab) => (
          <TabLink key={tab.to} {...tab} />
        ))}
      </ul>
    </nav>
  )
}
