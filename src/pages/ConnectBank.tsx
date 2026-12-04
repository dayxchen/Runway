import { Landmark } from 'lucide-react'
import { FullScreenLayout } from '../components/layout/FullScreenLayout'
import { EmptyState } from '../components/ui/States'

/** Connect a bank with Plaid. Built in Phase 8. */
export default function ConnectBank() {
  return (
    <FullScreenLayout documentTitle="Connect your bank" nav="back">
      <EmptyState
        icon={Landmark}
        title="Bank connections are on the way"
        body="Soon you'll be able to bring in transactions from your bank automatically."
        className="my-auto"
      />
    </FullScreenLayout>
  )
}
