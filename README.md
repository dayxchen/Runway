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
