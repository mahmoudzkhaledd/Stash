-- Restrict all user-facing policies to authenticated sessions.
alter policy "Users read own profile" on public.profiles to authenticated;
alter policy "Users update own profile" on public.profiles to authenticated;

alter policy "Users read own wallets" on public.wallets to authenticated;
alter policy "Users insert own wallets" on public.wallets to authenticated;
alter policy "Users update own wallets" on public.wallets to authenticated;

alter policy "Users read own balances" on public.wallet_balances to authenticated;

alter policy "Users read own transactions" on public.transactions to authenticated;

-- Apply least-privilege table grants.
-- Revoke ALL first so API roles do not retain TRUNCATE (which bypasses RLS),
-- REFERENCES, TRIGGER, or MAINTAIN from default privileges.
revoke all on table public.profiles from anon, authenticated;
revoke all on table public.currencies from anon, authenticated;
revoke all on table public.wallets from anon, authenticated;
revoke all on table public.wallet_balances from anon, authenticated;
revoke all on table public.transactions from anon, authenticated;

grant select on table public.currencies to authenticated;
grant select, update on table public.profiles to authenticated;
grant select, insert, update on table public.wallets to authenticated;
grant select on table public.wallet_balances to authenticated;
grant select on table public.transactions to authenticated;

-- Enforce the zero-balance invariant for direct wallet updates as well as RPC calls.
create or replace function public.prevent_archived_wallet_with_balance()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.archived_at is not null
     and old.archived_at is null
     and exists (
       select 1
       from public.wallet_balances b
       where b.wallet_id = new.id
         and b.amount_minor <> 0
     ) then
    raise exception 'A wallet can only be archived when all balances are zero';
  end if;
  return new;
end;
$$;

revoke execute on function public.prevent_archived_wallet_with_balance() from public, anon, authenticated;

drop trigger if exists enforce_wallet_archive on public.wallets;
create trigger enforce_wallet_archive
  before update of archived_at on public.wallets
  for each row execute function public.prevent_archived_wallet_with_balance();

revoke execute on function public.prevent_transaction_changes() from public, anon, authenticated;
