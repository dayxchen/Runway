// GET /api/plaid/connections: this person's connected banks (names and status, never tokens).
import { toDto, userItems } from '../../server/connections.js'
import { endpoint } from '../../server/http.js'
import { adminDb, requireUser } from '../../server/supabaseAdmin.js'

export default endpoint('GET', async (request) => {
  const userId = await requireUser(request)
  return { connections: (await userItems(adminDb(), userId)).map(toDto) }
})
