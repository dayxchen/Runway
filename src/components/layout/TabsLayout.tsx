import { Outlet } from 'react-router'
import { TabBar } from '../TabBar'

/** Screens with the bottom tab bar: Home, Activity, Budgets, Settings. */
export function TabsLayout() {
  return (
    <>
      <main className="flex flex-1 flex-col">
        <Outlet />
      </main>
      {/* sticky (not fixed) so content never hides behind it and no spacer is needed */}
      <TabBar className="sticky bottom-0 z-10" />
    </>
  )
}
