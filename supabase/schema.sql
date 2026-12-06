-- Safe to Spend: database schema
--
-- Run this once in your Supabase project: Dashboard → SQL Editor → New query,
-- paste the whole file, then Run. Running it again is safe: it only adds what's
-- missing and re-creates the policies.
--
-- How the security works
-- * Every row has a user_id. Row Level Security (RLS) lets a signed-in person
--   read and change only their own rows, so the browser can talk to the
--   database directly with the publishable key.
-- * Signed-out visitors (the "anon" role) get no access to any table.
-- * Money is stored as whole cents (bigint), never as floating point.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

-- Spending and income categories. Ids are text so the starter categories can
-- keep readable ids ("food", "paycheck") that the app refers to.
create table if not exists public.categories (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id         text not null check (char_length(id) between 1 and 64),
  name       text not null check (char_length(btrim(name)) between 1 and 30),
  color      text not null check (color in ('marigold', 'green', 'red', 'blue', 'violet', 'teal', 'neutral')),
  icon       text not null check (char_length(icon) between 1 and 40),
  type       text not null check (type in ('income', 'expense')),
  position   integer not null default 0, -- display order
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.transactions (
  user_id               uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id                    text not null check (char_length(id) between 1 and 64),
  type                  text not null check (type in ('income', 'expense')),
  amount_cents          bigint not null check (amount_cents > 0), -- US cents
  original_amount_cents bigint check (original_amount_cents > 0), -- minor units of original_currency
  original_currency     text check (original_currency ~ '^[A-Z]{3}$'),
  exchange_rate         numeric check (exchange_rate > 0), -- a rate, not money
  category_id           text not null,
  date                  date not null,
  merchant              text check (char_length(merchant) <= 200),
  merchant_domain       text check (char_length(merchant_domain) <= 253),
  note                  text check (char_length(note) <= 1000),
  recurring_id          text,
  source                text not null default 'manual' check (source in ('manual', 'plaid')),
  plaid_transaction_id  text,
  created_at            timestamptz not null default now(), -- keeps same-day order
  primary key (user_id, id),
  foreign key (user_id, category_id) references public.categories (user_id, id),
  -- A converted amount comes with all three parts, or none.
  constraint transactions_conversion_complete check (
    (original_amount_cents is null) = (original_currency is null)
    and (original_currency is null) = (exchange_rate is null)
  ),
  -- A recurring bill is added at most once per due date, even if two devices sync at once.
  constraint transactions_one_per_recurring_date unique (user_id, recurring_id, date),
  -- Bank transactions are never imported twice (Phase 8).
  constraint transactions_unique_plaid_id unique (user_id, plaid_transaction_id)
);

create index if not exists transactions_by_date on public.transactions (user_id, date desc, created_at desc);
create index if not exists transactions_by_category on public.transactions (user_id, category_id);

-- A budget applies from its month until a later month's entry replaces it.
-- Either a fixed limit, or a share of income (with limit_cents 0).
-- Both empty means "no budget from this month on".
create table if not exists public.budgets (
  user_id           uuid not null default auth.uid() references auth.users (id) on delete cascade,
  category_id       text not null,
  month             text not null check (month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  limit_cents       bigint not null default 0 check (limit_cents >= 0),
  percent_of_income smallint check (percent_of_income between 1 and 100),
  updated_at        timestamptz not null default now(),
  primary key (user_id, category_id, month),
  foreign key (user_id, category_id) references public.categories (user_id, id) on delete cascade,
  constraint budgets_one_kind check (percent_of_income is null or limit_cents = 0)
);

create table if not exists public.recurring (
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id           text not null check (char_length(id) between 1 and 64),
  type         text not null check (type in ('income', 'expense')),
  amount_cents bigint not null check (amount_cents > 0),
  category_id  text not null,
  merchant     text check (char_length(merchant) <= 200),
  frequency    text not null check (frequency in ('weekly', 'biweekly', 'monthly')),
  next_date    date not null,
  start_date   date,
  created_at   timestamptz not null default now(),
  primary key (user_id, id),
  foreign key (user_id, category_id) references public.categories (user_id, id)
);

create index if not exists recurring_by_category on public.recurring (user_id, category_id);

-- One row per person.
create table if not exists public.user_settings (
  user_id          uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  payday_frequency text not null check (payday_frequency in ('weekly', 'biweekly', 'monthly')),
  next_payday      date not null,
  updated_at       timestamptz not null default now()
);

-- Bank connections (Phase 8). Holds each Plaid access token, which must
-- never reach a browser: RLS is on with NO policies and no grants for anon or
-- authenticated, so only the server (secret key, service_role) can read it.
create table if not exists public.plaid_items (
  item_id          text primary key,
  user_id          uuid not null references auth.users (id) on delete cascade,
  access_token     text not null,
  institution_id   text,
  institution_name text,
  cursor           text, -- where /transactions/sync left off
  last_synced_at   timestamptz,
  last_error       text,
  created_at       timestamptz not null default now()
);

create index if not exists plaid_items_by_user on public.plaid_items (user_id);

-- ---------------------------------------------------------------------------
-- Access: signed-in people get their own rows, nobody else gets anything
-- ---------------------------------------------------------------------------
-- Grants are explicit because newer Supabase projects no longer expose new
-- tables to the API automatically. RLS policies then narrow access to rows.

alter table public.categories    enable row level security;
alter table public.transactions  enable row level security;
alter table public.budgets       enable row level security;
alter table public.recurring     enable row level security;
alter table public.user_settings enable row level security;

revoke all on public.categories, public.transactions, public.budgets, public.recurring, public.user_settings from anon, authenticated;
grant select, insert, update, delete on public.categories, public.transactions, public.budgets, public.recurring, public.user_settings to authenticated;

-- The server (/api functions, using the secret key) adds bank transactions
-- for people. service_role skips RLS but still needs table access.
grant select, insert, update, delete on public.categories, public.transactions, public.plaid_items to service_role;

-- Bank tokens: server only. No policies, so signed-in people can't read them either.
alter table public.plaid_items enable row level security;
revoke all on public.plaid_items from anon, authenticated;

-- categories
drop policy if exists "Read own categories" on public.categories;
drop policy if exists "Add own categories" on public.categories;
drop policy if exists "Change own categories" on public.categories;
drop policy if exists "Delete own categories" on public.categories;
create policy "Read own categories" on public.categories for select to authenticated using ((select auth.uid()) = user_id);
create policy "Add own categories" on public.categories for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Change own categories" on public.categories for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Delete own categories" on public.categories for delete to authenticated using ((select auth.uid()) = user_id);

-- transactions
drop policy if exists "Read own transactions" on public.transactions;
drop policy if exists "Add own transactions" on public.transactions;
drop policy if exists "Change own transactions" on public.transactions;
drop policy if exists "Delete own transactions" on public.transactions;
create policy "Read own transactions" on public.transactions for select to authenticated using ((select auth.uid()) = user_id);
create policy "Add own transactions" on public.transactions for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Change own transactions" on public.transactions for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Delete own transactions" on public.transactions for delete to authenticated using ((select auth.uid()) = user_id);

-- budgets
drop policy if exists "Read own budgets" on public.budgets;
drop policy if exists "Add own budgets" on public.budgets;
drop policy if exists "Change own budgets" on public.budgets;
drop policy if exists "Delete own budgets" on public.budgets;
create policy "Read own budgets" on public.budgets for select to authenticated using ((select auth.uid()) = user_id);
create policy "Add own budgets" on public.budgets for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Change own budgets" on public.budgets for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Delete own budgets" on public.budgets for delete to authenticated using ((select auth.uid()) = user_id);

-- recurring
drop policy if exists "Read own recurring" on public.recurring;
drop policy if exists "Add own recurring" on public.recurring;
drop policy if exists "Change own recurring" on public.recurring;
drop policy if exists "Delete own recurring" on public.recurring;
create policy "Read own recurring" on public.recurring for select to authenticated using ((select auth.uid()) = user_id);
create policy "Add own recurring" on public.recurring for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Change own recurring" on public.recurring for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Delete own recurring" on public.recurring for delete to authenticated using ((select auth.uid()) = user_id);

-- user_settings
drop policy if exists "Read own settings" on public.user_settings;
drop policy if exists "Add own settings" on public.user_settings;
drop policy if exists "Change own settings" on public.user_settings;
drop policy if exists "Delete own settings" on public.user_settings;
create policy "Read own settings" on public.user_settings for select to authenticated using ((select auth.uid()) = user_id);
create policy "Add own settings" on public.user_settings for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Change own settings" on public.user_settings for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Delete own settings" on public.user_settings for delete to authenticated using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- Deleting a category, all in one step
-- ---------------------------------------------------------------------------
-- Moves its transactions and recurring items to "Other" (or "Other income"),
-- removes its budgets, then deletes it. Runs as the caller (security invoker),
-- so the RLS policies above still apply.

create or replace function public.delete_category(p_category_id text)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_type text;
  v_fallback text;
begin
  if v_user is null then
    raise exception 'Sign in first.' using errcode = '42501';
  end if;
  if p_category_id in ('other', 'other-income') then
    raise exception 'This category can''t be deleted. It''s where things go when a category is removed.' using errcode = 'P0001';
  end if;

  select c.type into v_type from public.categories c where c.user_id = v_user and c.id = p_category_id;
  if not found then
    return; -- already gone
  end if;
  v_fallback := case v_type when 'income' then 'other-income' else 'other' end;

  -- Make sure the fallback exists (it always should).
  insert into public.categories (user_id, id, name, color, icon, type, position)
  values (
    v_user, v_fallback,
    case v_type when 'income' then 'Other income' else 'Other' end,
    case v_type when 'income' then 'green' else 'neutral' end,
    case v_type when 'income' then 'hand-coins' else 'ellipsis' end,
    v_type, 1000
  )
  on conflict (user_id, id) do nothing;

  update public.transactions set category_id = v_fallback where user_id = v_user and category_id = p_category_id;
  update public.recurring    set category_id = v_fallback where user_id = v_user and category_id = p_category_id;
  delete from public.budgets    where user_id = v_user and category_id = p_category_id;
  delete from public.categories where user_id = v_user and id = p_category_id;
end;
$$;

revoke execute on function public.delete_category(text) from public, anon;
grant execute on function public.delete_category(text) to authenticated;
