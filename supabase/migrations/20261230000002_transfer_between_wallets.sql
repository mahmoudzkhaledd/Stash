create or replace function public.transfer_between_wallets(
  p_from_wallet_id uuid,
  p_to_wallet_id uuid,
  p_currency text,
  p_amount_minor bigint,
  p_out_transaction_id uuid,
  p_in_transaction_id uuid,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_count integer;
  v_balance bigint;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if v_user_id is null then raise exception 'Not authenticated'; end if;
  if p_from_wallet_id is null
     or p_to_wallet_id is null
     or p_currency is null
     or btrim(p_currency) = ''
     or p_amount_minor is null
     or p_amount_minor <= 0
     or p_out_transaction_id is null
     or p_in_transaction_id is null
     or p_out_transaction_id = p_in_transaction_id then
    raise exception 'Invalid transfer';
  end if;
  if p_from_wallet_id = p_to_wallet_id then
    raise exception 'Choose two different wallets';
  end if;
  if v_note is not null and char_length(v_note) > 500 then
    raise exception 'Note must be 500 characters or fewer';
  end if;

  perform 1
    from public.wallets w
    where w.id in (p_from_wallet_id, p_to_wallet_id)
      and w.user_id = v_user_id
      and w.archived_at is null
    order by w.id
    for update;
  get diagnostics v_count = row_count;
  if v_count <> 2 then
    raise exception 'Wallet not found or not available';
  end if;

  select b.amount_minor into v_balance
  from public.wallet_balances b
  where b.wallet_id = p_from_wallet_id and b.currency = p_currency
  for update;

  if v_balance is null or v_balance < p_amount_minor then
    raise exception 'Insufficient balance';
  end if;

  update public.wallet_balances
  set amount_minor = amount_minor - p_amount_minor,
      updated_at = now()
  where wallet_id = p_from_wallet_id and currency = p_currency;

  insert into public.wallet_balances(wallet_id, currency, amount_minor)
  values (p_to_wallet_id, p_currency, p_amount_minor)
  on conflict (wallet_id, currency)
  do update set amount_minor = public.wallet_balances.amount_minor + excluded.amount_minor,
                updated_at = now();

  insert into public.transactions(
    id, batch_id, user_id, wallet_id, type, status, currency, amount_minor, note
  ) values (
    p_out_transaction_id, p_out_transaction_id, v_user_id, p_from_wallet_id,
    'transfer_out', 'accepted', p_currency, p_amount_minor, v_note
  );

  insert into public.transactions(
    id, batch_id, user_id, wallet_id, type, status, currency, amount_minor, note
  ) values (
    p_in_transaction_id, p_out_transaction_id, v_user_id, p_to_wallet_id,
    'transfer_in', 'accepted', p_currency, p_amount_minor, v_note
  );
end;
$$;

revoke all on function public.transfer_between_wallets(uuid, uuid, text, bigint, uuid, uuid, text) from public, anon;
grant execute on function public.transfer_between_wallets(uuid, uuid, text, bigint, uuid, uuid, text) to authenticated;
