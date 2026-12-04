import { Plus } from 'lucide-react'
import { FullScreenLayout } from '../components/layout/FullScreenLayout'
import { EmptyState } from '../components/ui/States'

/** Add / edit a transaction. The form is built in Phase 2. */
export default function AddTransaction() {
  return (
    <FullScreenLayout title="Add expense" nav="close">
      <EmptyState icon={Plus} title="Almost ready" body="This is where you'll add expenses and income in a few taps." className="my-auto" />
    </FullScreenLayout>
  )
}
