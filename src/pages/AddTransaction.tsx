import { useSearchParams } from 'react-router'
import { FullScreenLayout } from '../components/layout/FullScreenLayout'
import { TransactionEditor } from '../components/transaction/TransactionEditor'
import { ErrorState, LoadingState } from '../components/ui/States'
import { useLoad } from '../hooks/useLoad'
import { listCategories, listTransactions } from '../lib/storage'

const loadFormData = () => Promise.all([listCategories(), listTransactions()])

/** /add, or /add?type=income to start on Income. */
export default function AddTransaction() {
  const [params] = useSearchParams()
  const defaultType = params.get('type') === 'income' ? 'income' : 'expense'
  const data = useLoad(loadFormData)

  if (data.status === 'ready') {
    const [categories, history] = data.data
    return <TransactionEditor categories={categories} history={history} defaultType={defaultType} />
  }

  return (
    <FullScreenLayout title={`Add ${defaultType}`}>
      {data.status === 'loading' ? (
        <LoadingState label="Getting things ready…" className="my-auto" />
      ) : (
        <ErrorState body={data.error.message} onRetry={data.reload} className="my-auto" />
      )}
    </FullScreenLayout>
  )
}
