# Setting up Supabase for sign-in and sync

Runway works without an account: data stays on the device. Connecting
a Supabase project adds email sign-in, and keeps each person's data in their
account so it's the same on every device.

People sign in with a **6-digit code** sent by email. There's no password, and
unlike a magic link, a code works inside the app installed on an iPhone's home
screen (links open in Safari, which keeps separate storage).

## 1. Create a project

1. Go to [supabase.com/dashboard](https://supabase.com/dashboard) and sign up (free).
2. **New project**. Pick a name (e.g. `runway`), set a database
   password (save it in your password manager) and pick the region closest to you.
3. Wait a minute or two while it starts.

## 2. Create the tables

1. In the left sidebar open **SQL Editor** → **New query**.
2. Paste the whole of [`schema.sql`](schema.sql) and click **Run**. You should see "Success. No rows returned".
3. Open **Table Editor**: you should see `categories`, `transactions`,
   `budgets`, `recurring`, `user_settings` and `plaid_items` (bank connections,
   readable only by the server). None of them should carry a red
   "RLS disabled" or "Unrestricted" label.

The file is safe to run again later (for example after an update).

## 3. Send a code instead of a link

By default Supabase emails a magic link. Change the two email templates so they show the code:

1. Go to **Authentication** → **Emails** → **Templates**.
2. Open **Magic link or OTP** (sometimes just "Magic Link"). Set:
   - Subject: `Your Runway code`
   - Body:
     ```html
     <h2>Your sign-in code</h2>
     <p>Enter this code in Runway:</p>
     <p style="font-size:28px;font-weight:700;letter-spacing:6px">{{ .Token }}</p>
     <p>It works for one hour. If you didn't ask for it, you can ignore this email.</p>
     ```
3. Do the same for **Confirm sign up**. Someone signing in for the very
   first time gets this template instead.
4. Save both.

## 4. Check the sign-in settings

1. **Authentication** → **Sign In / Providers** → **Email** is enabled (it is by default).
2. Leave **Email OTP expiration** at 3600 seconds (1 hour). If there's an
   **Email OTP length** setting, keep it at 6.
3. **Authentication** → **URL Configuration**:
   - **Site URL**: `http://localhost:5173` for now (change it to your Vercel
     address when you deploy).
   - **Redirect URLs**: add `http://localhost:5173/**` (and later
     `https://your-app.vercel.app/**`).

## 5. Connect the app

1. Click **Connect** at the top of the dashboard, or go to **Project Settings** → **API Keys**.
2. Copy the **Project URL** and the **publishable key** (starts with `sb_publishable_`).
   - Use the publishable key, **never the secret key** (`sb_secret_…`). The
     publishable key is safe in the browser because the security rules from
     step 2 limit everyone to their own rows. The app refuses to start with a secret key.
   - Older projects may show a legacy "anon" key instead. It works too, but
     Supabase is retiring those in early 2027, so prefer the publishable key.
3. In the project folder, copy `.env.example` to `.env.local` and fill in:
   ```
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```
4. Restart `npm run dev`. `.env.local` is git-ignored, so it never gets committed.

## 6. Try it

1. Open the app → **Settings** → **Sign in**.
2. Enter your email → **Email me a code** → type the 6-digit code from the email.
3. If you had data on this device, you'll be asked **Bring your data with
   you?** Choose **Move to my account**.
4. Open the app in another browser, sign in with the same email, and your data is there.

To check the security rules: sign in with a second email address in a private
window. That account should start empty and never see the first account's data.

## Things to know

- **Email limits.** Supabase's built-in email sender is for trying things
  out. It sends only a few emails per hour, and newer projects may only
  deliver to members of your Supabase team. For real users, add your own
  email provider (e.g. Resend or Postmark) under **Authentication** →
  **Emails** → **SMTP Settings**. You can see the current limits under
  **Authentication** → **Rate Limits**.
- **A new code once a minute.** The app counts down before offering "Send a new code".
- **Signing out** only signs out this device. The data stays in the account.
- **Appearance** (light/dark) stays per device on purpose.
- **Deleting your account** isn't built into the app yet. Delete the user
  under **Authentication** → **Users**; their rows are removed with them.

## How it fits together

- `src/lib/storage.ts`: the only data API the screens use. It checks the
  rules, then calls the device backend (`localBackend.ts`) or the account
  backend (`remoteBackend.ts`), depending on whether someone is signed in.
- `src/lib/auth.ts`: sign-in with email codes, and who's signed in.
- `src/lib/moveData.ts`: moves device data into the account. It's safe to
  retry, because rows that already exist are skipped.
- `supabase/schema.sql`: the tables, Row Level Security policies, and a
  `delete_category` function that moves a category's transactions to
  "Other" and deletes the category in one step.
