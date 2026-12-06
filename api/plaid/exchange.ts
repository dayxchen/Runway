// POST /api/plaid/exchange { publicToken }: swaps Link's one-time public token
// for a permanent access token, stores it where only the server can read it,
// then brings in the first transactions.
import { syncItem, type PlaidItemRow } from '../../server/bankSync.js'
import { toDto } from '../../server/connections.js'
import { ApiError, endpoint, readJson } from '../../server/http.js'
import { plaid, plaidFailure } from '../../server/plaid.js'
import { adminDb, check, requireUser } from '../../server/supabaseAdmin.js'

export default endpoint('POST', async (request) => {
  const userId = await requireUser(request)
  const { publicToken } = await readJson(request)
  if (typeof publicToken !== 'string' || !publicToken) throw new ApiError(400, 'bad_request', 'The bank connection was incomplete. Please try again.')

  let accessToken: string
  let itemId: string
  let institutionName: string | null = null
  let institutionId: string | null = null
  try {
    const exchanged = await plaid().item.exchangePublicToken({ public_token: publicToken })
    accessToken = exchanged.access_token
    itemId = exchanged.item_id
    const { item } = await plaid().item.get({ access_token: accessToken })
    institutionId = item.institution_id ?? null
    institutionName = item.institution_name ?? null
  } catch (error) {
    throw plaidFailure(error)
  }

  const db = adminDb()
  const row: PlaidItemRow = {
    item_id: itemId,
    user_id: userId,
    access_token: accessToken, // stays on the server
    institution_name: institutionName,
    cursor: null,
    last_synced_at: null,
    last_error: null,
  }
  check(await db.from('plaid_items').upsert({ ...row, institution_id: institutionId }, { onConflict: 'item_id' }), 'save bank connection')

  // Plaid may still be gathering transactions; the app asks again if not ready.
  const sync = await syncItem(db, row).catch(() => ({ added: 0, updated: 0, removed: 0, ready: false }))
  return { connection: toDto({ ...row, last_synced_at: sync.ready ? new Date().toISOString() : null }), sync }
})
