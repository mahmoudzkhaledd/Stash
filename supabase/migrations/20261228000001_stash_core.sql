create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_display_name_length check (display_name is null or char_length(display_name) <= 100)
);

create table if not exists public.currencies (
  code text primary key,
  minor_unit_precision integer not null check (minor_unit_precision between 0 and 3),
  constraint currencies_code_format check (code ~ '^[A-Z]{3}$')
);

insert into public.currencies(code, minor_unit_precision) values
  ('EGP', 2), ('USD', 2), ('EUR', 2), ('GBP', 2), ('AED', 2), ('SAR', 2)
on conflict (code) do update set minor_unit_precision = excluded.minor_unit_precision;

create table if not exists public.wallets (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  icon text not null default 'wallet',
  color text,
  target_amount bigint,
  target_currency text references public.currencies(code),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint wallets_name_length check (char_length(name) between 1 and 100),
  constraint wallets_target_pair check (
    (target_amount is null and target_currency is null)
    or (target_amount is not null and target_amount > 0 and target_currency is not null)
  )
);

create table if not exists public.wallet_balances (
  wallet_id uuid not null references public.wallets(id) on delete cascade,
  currency text not null references public.currencies(code),
  amount_minor bigint not null default 0 check (amount_minor >= 0),
  updated_at timestamptz not null default now(),
  primary key (wallet_id, currency)
);

create type public.transaction_type as enum ('deposit', 'withdrawal', 'reversal');
create type public.transaction_status as enum ('accepted', 'rejected');

create table if not exists public.transactions (
  id uuid primary key,
  batch_id uuid,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  wallet_id uuid not null references public.wallets(id),
  type public.transaction_type not null,
  status public.transaction_status not null default 'accepted',
  currency text not null references public.currencies(code),
  amount_minor bigint not null check (amount_minor > 0),
  note text,
  reversal_of uuid references public.transactions(id),
  created_at timestamptz not null default now(),
  constraint transactions_note_length check (note is null or char_length(note) <= 500)
);

alter table public.profiles enable row level security;
alter table public.currencies enable row level security;
alter table public.wallets enable row level security;
alter table public.wallet_balances enable row level security;
alter table public.transactions enable row level security;

create policy "Users read own profile" on public.profiles for select using ((select auth.uid()) = id);
create policy "Users update own profile" on public.profiles for update using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "Authenticated users read currencies" on public.currencies for select
  to authenticated using (true);

create policy "Users read own wallets" on public.wallets for select using ((select auth.uid()) = user_id);
create policy "Users insert own wallets" on public.wallets for insert
  with check ((select auth.uid()) = user_id);
create policy "Users update own wallets" on public.wallets for update
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "Users read own balances" on public.wallet_balances for select
  using (exists (
    select 1 from public.wallets w
    where w.id = wallet_id and w.user_id = (select auth.uid())
  ));

create policy "Users read own transactions" on public.transactions for select
  using ((select auth.uid()) = user_id);

revoke insert, update, delete on public.transactions from authenticated;
revoke insert, update, delete on public.transactions from anon;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles(id, display_name)
  values (new.id, new.raw_user_meta_data ->> 'display_name')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create or replace function public.prevent_archived_wallet_with_balance()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.archived_at is not null and (old.archived_at is null)
     and exists (
       select 1 from public.wallet_balances b
       where b.wallet_id = new.id and b.amount_minor <> 0
     ) then
    raise exception 'A wallet can only be archived when all balances are zero';
  end if;
  return new;
end;
$$;

drop trigger if exists enforce_wallet_archive on public.wallets;
create trigger enforce_wallet_archive
  before update of archived_at on public.wallets
  for each row execute function public.prevent_archived_wallet_with_balance();

create or replace function public.prevent_transaction_changes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'The transaction ledger is append-only';
end;
$$;

drop trigger if exists transactions_append_only_update on public.transactions;
create trigger transactions_append_only_update
  before update on public.transactions
  for each row execute function public.prevent_transaction_changes();

drop trigger if exists transactions_append_only_delete on public.transactions;
create trigger transactions_append_only_delete
  before delete on public.transactions
  for each row execute function public.prevent_transaction_changes();
