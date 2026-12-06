import { MapPinOff } from 'lucide-react'
import { Screen } from '../components/layout/Screen'
import { ButtonLink } from '../components/ui/Button'
import { EmptyState } from '../components/ui/States'

export default function NotFound() {
  return (
    <Screen title="Page not found" hideTitle>
      <EmptyState
        icon={MapPinOff}
        title="We couldn't find that page"
        level={1}
        body="The link may be old or mistyped."
        className="my-auto"
        action={
          <ButtonLink to="/" size="sm">
            Go home
          </ButtonLink>
        }
      />
    </Screen>
  )
}
