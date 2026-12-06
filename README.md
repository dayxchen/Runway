# Safe to Spend

A mobile-first app that answers one question: how much can I spend until payday?
Built with React, TypeScript, Vite and Tailwind. (A fuller README comes with the final phase.)

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # unit tests
```

Without any setup, everything is saved on your device (localStorage).

## Accounts and sync (optional)

To let people sign in and keep their data in sync across devices, connect a
free Supabase project. Follow [supabase/README.md](supabase/README.md); it
takes about ten minutes. The database tables and security rules are in
[supabase/schema.sql](supabase/schema.sql).

## Bank connections (optional, Plaid Sandbox)

Signed-in people can connect a test bank through Plaid Link. Transactions
come in on their own, and the Plaid access token stays on the server.

1. Set up accounts first (above), then run `supabase/schema.sql` again to add the `plaid_items` table.
2. Create a free account at [dashboard.plaid.com](https://dashboard.plaid.com), then copy the
   **client ID** and **Sandbox secret** from Developers → Keys.
3. In Supabase → Project Settings → API Keys, create a **secret key** (`sb_secret_…`).
4. Add these to `.env.local` (no `VITE_` prefix: they stay on the server):
   ```
   SUPABASE_SECRET_KEY=sb_secret_...
   PLAID_CLIENT_ID=...
   PLAID_SECRET=...
   PLAID_ENV=sandbox
   ```
5. Restart `npm run dev`. Its dev server also runs the `/api` functions, the same files Vercel deploys.
6. In the app: Settings → Connect a bank → Connect bank. In Plaid's window pick
   any bank (e.g. First Platypus Bank) and log in with `user_good` / `pass_good`.

How it's built:
- `api/plaid/*.ts` (Vercel functions): `link-token`, `exchange`, `sync`, `connections` and `disconnect`.
- `server/`: shared server code. `bankSync.ts` runs Plaid's `/transactions/sync`; `plaidMapping.ts` turns Plaid transactions into ours (in cents, with categories, skipping transfers between your own accounts).
- The access token lives in `plaid_items`, a table with Row Level Security on and no policies, so only the server's secret key can read it.
