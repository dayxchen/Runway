/*
 * Small helpers shared by the /api functions: JSON responses and errors whose
 * message is safe to show to people. Anything unexpected is logged on the
 * server and returned as a generic message, so no internal details leak.
 */

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  })
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  try {
    const body: unknown = await request.json()
    if (body && typeof body === 'object' && !Array.isArray(body)) return body as Record<string, unknown>
  } catch {
    // fall through
  }
  throw new ApiError(400, 'bad_request', "The request wasn't understood. Please try again.")
}

type Handler = (request: Request) => Promise<unknown>

/** Wraps a handler as a Vercel function ({ fetch }) that only answers one HTTP method. */
export function endpoint(method: 'GET' | 'POST', handler: Handler) {
  return {
    async fetch(request: Request): Promise<Response> {
      if (request.method !== method) {
        return json({ error: { code: 'method_not_allowed', message: `Use ${method}.` } }, 405)
      }
      try {
        return json(await handler(request))
      } catch (error) {
        if (error instanceof ApiError) {
          return json({ error: { code: error.code, message: error.message } }, error.status)
        }
        console.error(error)
        return json({ error: { code: 'server_error', message: 'Something went wrong on our side. Please try again.' } }, 500)
      }
    },
  }
}
