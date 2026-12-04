import { useEffect } from 'react'
import { isRouteErrorResponse, useRouteError } from 'react-router'
import { PhoneColumn } from '../components/layout/RootLayout'
import { ButtonLink } from '../components/ui/Button'
import { ErrorState } from '../components/ui/States'

/** Shown when a screen crashes, instead of a blank page. */
export default function RouteError() {
  const error = useRouteError()
  // Log for debugging; the person sees a plain-language message.
  useEffect(() => console.error(error), [error])

  const body = isRouteErrorResponse(error)
    ? `The page returned an error (${error.status}). Your data is safe.`
    : 'Something on this screen broke. Your data is safe. Reloading usually fixes it.'

  return (
    <PhoneColumn>
      <title>Something went wrong · Safe to Spend</title>
      <main className="my-auto px-5">
        <ErrorState title="Something went wrong" body={body} onRetry={() => window.location.reload()} />
        <div className="flex justify-center">
          <ButtonLink to="/" variant="ghost" size="sm" reloadDocument>
            Go home
          </ButtonLink>
        </div>
      </main>
    </PhoneColumn>
  )
}
