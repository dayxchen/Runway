# Runway

**Know what's safe to spend until payday.**

Runway is a mobile-first money app built around one number: how much you can
spend between now and your next paycheck, after the bills that are still to
come. Everything else (activity, budgets, recurring bills, bank sync) is there
to make that number trustworthy.

<!-- Replace with your Vercel address after deploying (see "Deploy to Vercel"). -->
**Live demo:** _coming soon_. Open it, tap **Try with sample data**, and look around. You can add it to your home screen too.

<p>
  <img src="docs/screenshots/home.png" width="200" alt="Home: $873 safe to spend until payday on Tue, Dec 15, about $87 a day, with bills coming up and recent spending">
  <img src="docs/screenshots/activity.png" width="200" alt="Activity: transactions grouped by day with merchant logos, search and filters">
  <img src="docs/screenshots/budgets.png" width="200" alt="Budgets: monthly limits per category with progress bars">
  <img src="docs/screenshots/add-expense.png" width="200" alt="Add expense: a big $6.50 amount, category chips, place, date and note">
  <img src="docs/screenshots/home-dark.png" width="200" alt="Home in dark mode">
</p>

## What it does

- **Safe to spend.** Income received this month, minus everything spent, minus
  the bills due before your next payday, spread over the days that are left.
  Tap the ⓘ to see the sum.
- **Fast entry.** A big amount, one tap for the category, done. Spending in
  another currency is converted at that day's rate (with a manual rate when
  you're offline).
- **Activity.** Search, filters, and merchant logos.
- **Budgets.** A fixed amount or a share of your income per category, carried
  over month to month.
- **Recurring bills and paychecks**, added on their own when they're due.
- **Accounts and sync** (optional). Sign in with a 6-digit email code, with no
  password, and your data is the same on every device.
- **Bank connections** (optional, Plaid Sandbox). Transactions arrive by
  themselves, categorized and without duplicates. Transfers between your own
  accounts are skipped.
- **Installable and offline.** Add it to your home screen. It opens without a
  connection, and data saved on the device keeps working offline.
- **Light and dark**, following your phone or set by hand.
- **CSV export** for spreadsheets.

## Design and accessibility

Designed in Figma first: the color, type and spacing tokens, the components
(transaction row, budget row, tab bar) and five key screens. They were then
built to match at 390px. The in-app **Settings → Design system** page shows
the components live.

Accessibility was part of every phase, not a final pass:

- Checked with **axe-core on every screen and dialog, in light and dark**
  (WCAG 2.2 A/AA plus best practices): no violations.
- **Keyboard:** every control is reachable and has a visible focus ring, and
  focus never hides behind the sticky tab bar. Dialogs trap and return focus.
  After an action removes the button you pressed, focus moves somewhere
  sensible.
- **Screen readers:** real headings and landmarks. The chart comes with a data
  table. Errors and status messages are announced.
- **Zoom and text size:** works at 320px wide and with text at 200% (sizes
  are in rem, so they follow your browser's font size).
- **Color:** every text pairing meets 4.5:1 in both themes, including hover
  states. Meaning is never shown by color alone.
- **Reduced motion** is respected.

## How it's built

React 19, TypeScript, Vite, Tailwind CSS 4, React Router, Recharts,
date-fns, Supabase (auth + Postgres), Plaid, vite-plugin-pwa, and Vitest.

Some decisions worth knowing:

- **Money is whole cents** (integers) everywhere, from the input box to the
  database. Currency conversion uses BigInt, so there's no float rounding.
- **One data layer.** Screens only call `src/lib/storage.ts`. It checks the
  rules, then saves to the device (`localStorage`) when signed out, or to the
  person's Supabase account when signed in.
- **No secrets in the browser.** The browser only gets `VITE_` variables: the
  Supabase URL and *publishable* key, which is safe because Row Level Security
  limits everyone to their own rows. The Supabase secret key and the Plaid keys
  live only in the serverless functions in `api/`.
- **The Plaid access token never leaves the server.** It's stored in a table
  with Row Level Security on and no policies, so only the server's secret key
  can read it.
- **Sample data** is built from today's date (about three months of
  believable spending) and is only offered when signed out, so it can never
  mix with real data.

```
api/plaid/        Vercel functions: link-token, exchange, sync, connections, disconnect
server/           Shared server code: Plaid client, sync, Plaid → Runway mapping
src/lib/          Data layer, money and date maths, Safe to spend, budgets, sample data
src/components/   UI components (built from the Figma components)
src/pages/        Screens
supabase/         Database schema and setup guide
```

## Run it locally

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # unit tests
npm run lint
npm run build    # type-checks, then builds into dist/
```

With no setup, everything is saved on your device. Accounts and bank
connections are optional extras.

### Accounts and sync (optional)

Connect a free Supabase project. Follow [supabase/README.md](supabase/README.md),
which takes about ten minutes. The tables and security rules are in
[supabase/schema.sql](supabase/schema.sql).

### Bank connections (optional, Plaid Sandbox)

1. Set up accounts first (above). `schema.sql` also creates the `plaid_items` table.
2. Create a free account at [dashboard.plaid.com](https://dashboard.plaid.com), then copy the
   **client ID** and **Sandbox secret** from Developers → Keys.
3. In Supabase → Project Settings → API Keys, create a **secret key** (`sb_secret_…`).
4. Add these to `.env.local` (no `VITE_` prefix, so they stay on the server):
   ```
   SUPABASE_SECRET_KEY=sb_secret_...
   PLAID_CLIENT_ID=...
   PLAID_SECRET=...
   PLAID_ENV=sandbox
   ```
5. Restart `npm run dev`. The dev server also runs the `/api` functions (the same files Vercel deploys).
6. In the app: Settings → Connect a bank → Connect bank. In Plaid's window pick
   any bank (e.g. First Platypus Bank) and log in with `user_good` / `pass_good`.

The app only runs in Plaid **Sandbox**: the server refuses any other `PLAID_ENV`.

## Deploy to Vercel

1. **Push to GitHub**, then go to [vercel.com/new](https://vercel.com/new) and
   import the repository. Vercel detects Vite. Keep the build command
   (`npm run build`) and the output folder (`dist`).
2. **Add environment variables** before the first deploy, under the project's
   **Settings → Environment Variables**, for Production and Preview:

   | Name | Value | Notes |
   | --- | --- | --- |
   | `VITE_SUPABASE_URL` | `https://<ref>.supabase.co` | Read at build time |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_…` | Read at build time |
   | `SUPABASE_SECRET_KEY` | `sb_secret_…` | Server only. Mark it **Sensitive** |
   | `PLAID_CLIENT_ID` | from Plaid | Server only |
   | `PLAID_SECRET` | Plaid **Sandbox** secret | Server only. Mark it **Sensitive** |
   | `PLAID_ENV` | `sandbox` | |

   Leave all six out to deploy a device-only version (no sign-in or bank).
   Vercel only applies variable changes to new deploys, so **redeploy** after
   changing any.
3. **Deploy.** `vercel.json` sends every page to the app, while `/api/*` and
   real files (the service worker, icons) are served as they are.
4. **Point Supabase at the new address.** Authentication → URL Configuration:
   set **Site URL** to `https://<your-app>.vercel.app` and add
   `https://<your-app>.vercel.app/**` to **Redirect URLs**.
5. **Let visitors sign in.** Supabase's built-in email only sends a few emails
   an hour, and may only deliver to your own team. Add an email provider (e.g.
   Resend) under Authentication → Emails → SMTP Settings.
6. **Check it:** open the site, try the sample data, add it to your home
   screen, sign in on two devices, and connect a Sandbox bank.

Preview deploys get their own address. If you want to sign in on those too,
add `https://*-<your-team>.vercel.app/**` to Supabase's Redirect URLs.

## Credits

Company logos by [Hunter](https://hunter.io/api/logo). Exchange rates by
[Frankfurter](https://frankfurter.dev). Icons by [Lucide](https://lucide.dev).
Type: Bricolage Grotesque and DM Sans (Google Fonts).
