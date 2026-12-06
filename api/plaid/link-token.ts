// POST /api/plaid/link-token: a short-lived token that opens Plaid Link (Sandbox) for this person.
import { endpoint } from '../../server/http.js'
import { plaid, plaidFailure } from '../../server/plaid.js'
import { requireUser } from '../../server/supabaseAdmin.js'

export default endpoint('POST', async (request) => {
  const userId = await requireUser(request)
  try {
    const response = await plaid().link.createToken({
      user: { client_user_id: userId }, // an opaque id, no personal details
      client_name: 'Safe to Spend',
      products: ['transactions'],
      country_codes: ['US'],
      language: 'en',
      transactions: { days_requested: 90 },
    })
    return { linkToken: response.link_token }
  } catch (error) {
    throw plaidFailure(error)
  }
})
