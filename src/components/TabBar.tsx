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

/*
 * With large text the tab bar grows, but a phone doesn't get wider. Like
 * native tab bars, its labels, icons and Add button stop growing at the size
 * that still fits a 390px screen (min(rem, vw)): unchanged at normal size.
 */
function TabLink({ to, label, icon: Icon }: Tab) {
  return (
    <li className="flex min-w-0 flex-1">
      <NavLink
        to={to}
        end={to === '/'} // "/" would otherwise match every route
        className={({ isActive }) =>
          cn(
            'flex min-w-0 flex-1 flex-col items-center gap-1 rounded-tile pt-1 pb-1.5 text-[min(0.6875rem,3.4vw)] leading-[1.27] transition-colors',
            isActive ? 'font-semibold text-ink' : 'font-medium text-muted hover:text-ink',
          )
        }
      >
        <Icon aria-hidden className="size-[min(1.5rem,7vw)]" />
        <span className="max-w-full truncate">{label}</span>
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
        <li className="flex min-w-0 flex-1 justify-center">
          <Link
            to="/add"
            aria-label="Add a transaction"
            className="flex size-[min(3.25rem,15vw)] items-center justify-center rounded-full bg-ink text-surface transition-[background-color,scale] duration-150 hover:bg-ink/90 motion-safe:active:scale-95"
          >
            <Plus aria-hidden className="size-[min(1.5rem,7vw)]" />
          </Link>
        </li>
        {rightTabs.map((tab) => (
          <TabLink key={tab.to} {...tab} />
        ))}
      </ul>
    </nav>
  )
}
