grant usage on schema public to authenticated, anon;

grant select on table public.currencies to authenticated;
grant select on table public.profiles to authenticated;
grant select, update on table public.profiles to authenticated;

grant select, insert, update on table public.wallets to authenticated;
grant select on table public.wallet_balances to authenticated;
grant select on table public.transactions to authenticated;

revoke all on table public.currencies from anon;
revoke all on table public.profiles from anon;
revoke all on table public.wallets from anon;
revoke all on table public.wallet_balances from anon;
revoke all on table public.transactions from anon;

revoke insert, update, delete on table public.wallet_balances from authenticated;
revoke insert, update, delete on table public.transactions from authenticated;
