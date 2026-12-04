import { ChartPie } from 'lucide-react'
import { Screen } from '../components/layout/Screen'
import { EmptyState } from '../components/ui/States'

/** Monthly budgets per category. Month switcher and editing arrive in Phase 6. */
export default function Budgets() {
  return (
    <Screen title="Budgets">
      <EmptyState
        icon={ChartPie}
        title="No budgets yet"
        body="Soon you'll be able to set a monthly limit for each category and see how you're tracking."
      />
    </Screen>
  )
}
