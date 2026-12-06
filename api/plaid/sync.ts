// POST /api/plaid/sync { connectionId? }: brings in new bank transactions
// (Plaid /transactions/sync) for one connection, or all of this person's.
import { syncItem, type SyncCounts } from '../../server/bankSync.js'
import { toDto, userItems } from '../../server/connections.js'
import { ApiError, endpoint, readJson } from '../../server/http.js'
import { adminDb, requireUser } from '../../server/supabaseAdmin.js'

export default endpoint('POST', async (request) => {
  const userId = await requireUser(request)
  const { connectionId } = await readJson(request)
  const db = adminDb()
  const items = (await userItems(db, userId)).filter((i) => !connectionId || i.item_id === connectionId)
  if (connectionId && items.length === 0) throw new ApiError(404, 'not_found', 'That bank connection no longer exists.')

  const total: SyncCounts = { added: 0, updated: 0, removed: 0, ready: true }
  const errors: string[] = []
  // One bank failing doesn't stop the others.
  for (const item of items) {
    try {
      const counts = await syncItem(db, item)
      total.added += counts.added
      total.updated += counts.updated
      total.removed += counts.removed
      total.ready &&= counts.ready
    } catch (error) {
      errors.push(error instanceof ApiError ? error.message : "Couldn't update one of your banks.")
    }
  }
  const connections = (await userItems(db, userId)).map(toDto)
  if (items.length > 0 && errors.length === items.length) throw new ApiError(502, 'bank_unavailable', errors[0])
  return { ...total, connections }
})
