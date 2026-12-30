drop trigger if exists enforce_wallet_archive on public.wallets;
drop function if exists public.prevent_archived_wallet_with_balance();

create or replace function public.archive_wallet(p_wallet_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  delete from public.wallet_balances
  where wallet_id = p_wallet_id
    and exists (
      select 1
      from public.wallets w
      where w.id = p_wallet_id
        and w.user_id = v_user_id
    );

  update public.wallets
  set archived_at = now(), updated_at = now()
  where id = p_wallet_id
    and user_id = v_user_id
    and archived_at is null;

  if not found then
    raise exception 'Wallet not found';
  end if;
end;
$$;

revoke all on function public.archive_wallet(uuid) from public, anon;
grant execute on function public.archive_wallet(uuid) to authenticated;
