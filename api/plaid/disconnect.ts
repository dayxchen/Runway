// POST /api/plaid/disconnect { connectionId }: removes the bank connection at
// Plaid and deletes its access token. Transactions already brought in stay.
import { ApiError, endpoint, readJson } from '../../server/http.js'
import { plaid, plaidErrorCode, plaidFailure } from '../../server/plaid.js'
import { adminDb, check, requireUser } from '../../server/supabaseAdmin.js'

export default endpoint('POST', async (request) => {
  const userId = await requireUser(request)
  const { connectionId } = await readJson(request)
  if (typeof connectionId !== 'string') throw new ApiError(400, 'bad_request', 'Which bank should be disconnected?')

  const db = adminDb()
  const rows = check(
    await db.from('plaid_items').select('access_token').eq('user_id', userId).eq('item_id', connectionId),
    'read bank connection',
  ) as { access_token: string }[]
  if (rows.length === 0) return { ok: true } // already gone

  try {
    await plaid().item.remove({ access_token: rows[0].access_token })
  } catch (error) {
    // If Plaid no longer knows the token, it's already disconnected there.
    const code = plaidErrorCode(error)
    if (code !== 'ITEM_NOT_FOUND' && code !== 'INVALID_ACCESS_TOKEN') throw plaidFailure(error)
  }
  check(await db.from('plaid_items').delete().eq('user_id', userId).eq('item_id', connectionId), 'delete bank connection')
  return { ok: true }
})
