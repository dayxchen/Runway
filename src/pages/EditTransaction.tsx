import { SearchX } from 'lucide-react'
import { useCallback } from 'react'
import { useParams } from 'react-router'
import { FullScreenLayout } from '../components/layout/FullScreenLayout'
import { TransactionEditor } from '../components/transaction/TransactionEditor'
import { ButtonLink } from '../components/ui/Button'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States'
import { useLoad } from '../hooks/useLoad'
import { getTransaction, listCategories, listTransactions } from '../lib/storage'

export default function EditTransaction() {
  const { id = '' } = useParams()
  const load = useCallback(() => Promise.all([getTransaction(id), listCategories(), listTransactions()]), [id])
  const data = useLoad(load)

  if (data.status === 'ready' && data.data[0]) {
    const [transaction, categories, history] = data.data
    // key: a different id means a fresh form, not leftover state.
    return <TransactionEditor key={transaction.id} initial={transaction} categories={categories} history={history} />
  }

  return (
    <FullScreenLayout title="Edit transaction">
      {data.status === 'loading' && <LoadingState label="Getting this transaction…" className="my-auto" />}
      {data.status === 'error' && <ErrorState body={data.error.message} onRetry={data.reload} className="my-auto" />}
      {data.status === 'ready' && (
        <EmptyState
          icon={SearchX}
          title="We couldn't find this transaction"
          body="It may have been deleted."
          className="my-auto"
          action={
            <ButtonLink to="/activity" size="sm" replace>
              Go to Activity
            </ButtonLink>
          }
        />
      )}
    </FullScreenLayout>
  )
}
