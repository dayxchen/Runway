import { createBrowserRouter } from 'react-router'
import { RootLayout } from './components/layout/RootLayout'
import { TabsLayout } from './components/layout/TabsLayout'
import Activity from './pages/Activity'
import AddTransaction from './pages/AddTransaction'
import Budgets from './pages/Budgets'
import ConnectBank from './pages/ConnectBank'
import Dashboard from './pages/Dashboard'
import DesignSystem from './pages/DesignSystem'
import EditTransaction from './pages/EditTransaction'
import NotFound from './pages/NotFound'
import CategorySettings from './pages/CategorySettings'
import PaydaySettings from './pages/PaydaySettings'
import RecurringEditor from './pages/RecurringEditor'
import RecurringList from './pages/RecurringList'
import RouteError from './pages/RouteError'
import Settings from './pages/Settings'
import SignIn from './pages/SignIn'

// Created once, outside React, as the React Router docs require.
export const router = createBrowserRouter([
  {
    Component: RootLayout,
    ErrorBoundary: RouteError,
    children: [
      {
        // Tab screens share the bottom tab bar.
        Component: TabsLayout,
        children: [
          { index: true, Component: Dashboard },
          { path: 'activity', Component: Activity },
          { path: 'budgets', Component: Budgets },
          { path: 'settings', Component: Settings },
          { path: 'design', Component: DesignSystem },
          { path: '*', Component: NotFound },
        ],
      },
      // Full-screen pages without the tab bar.
      { path: 'add', Component: AddTransaction },
      { path: 'transactions/:id', Component: EditTransaction },
      { path: 'connect-bank', Component: ConnectBank },
      { path: 'sign-in', Component: SignIn },
      { path: 'settings/payday', Component: PaydaySettings },
      { path: 'settings/recurring', Component: RecurringList },
      { path: 'settings/recurring/new', Component: RecurringEditor },
      { path: 'settings/recurring/:id', Component: RecurringEditor },
      { path: 'settings/categories', Component: CategorySettings },
    ],
  },
])
