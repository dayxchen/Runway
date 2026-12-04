import { Wallet } from 'lucide-react'
import { ButtonLink } from '../components/ui/Button'
import { EmptyState } from '../components/ui/States'

/**
 * Home. Phase 1 shows the hero frame and the first-run empty state;
 * the Safe to spend number, bar and lists arrive in Phase 3.
 */
export default function Dashboard() {
  return (
    <>
      <title>Safe to Spend</title>
      <section
        aria-labelledby="safe-to-spend"
        className="rounded-b-hero bg-marigold px-6 pt-[calc(env(safe-area-inset-top)+1.5rem)] pb-7 text-ink"
      >
        <p className="text-button font-semibold">Hi there</p>
        <div className="flex flex-col gap-1 pt-7">
          <h1 id="safe-to-spend" className="text-button font-medium">
            Safe to spend
          </h1>
          <p className="text-body">Add your income and a few expenses, and we'll work out what you can spend until payday.</p>
        </div>
      </section>

      <div className="flex flex-1 flex-col px-5 pt-6 pb-8">
        <EmptyState
          icon={Wallet}
          title="Nothing here yet"
          body="Add your first expense or paycheck. It only takes a few taps."
          action={
            <ButtonLink to="/add" size="sm">
              Add expense
            </ButtonLink>
          }
        />
      </div>
    </>
  )
}
