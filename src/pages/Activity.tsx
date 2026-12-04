import { Inbox } from 'lucide-react'
import { Screen } from '../components/layout/Screen'
import { ButtonLink } from '../components/ui/Button'
import { EmptyState } from '../components/ui/States'

/** All transactions. Search, filters and the day-grouped list arrive in Phase 2. */
export default function Activity() {
  return (
    <Screen title="Activity">
      <EmptyState
        icon={Inbox}
        title="No transactions yet"
        body="Everything you add, or bring in from your bank, shows up here by day."
        action={
          <ButtonLink to="/add" size="sm">
            Add expense
          </ButtonLink>
        }
      />
    </Screen>
  )
}
