create or replace function public.add_money_batch(
  p_batch_id uuid,
  p_currency text,
  p_total_minor bigint,
  p_allocations jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_allocation record;
  v_wallet_id uuid;
  v_amount_minor bigint;
  v_transaction_id uuid;
  v_count integer;
  v_sum bigint;
begin
  if v_user_id is null then raise exception 'Not authenticated'; end if;
  if p_batch_id is null or p_total_minor <= 0 then
    raise exception 'Invalid batch';
  end if;
  if jsonb_typeof(p_allocations) <> 'array' or jsonb_array_length(p_allocations) = 0 then
    raise exception 'Allocations must be a non-empty array';
  end if;

  select count(*), coalesce(sum((item.value->>'amount_minor')::bigint), 0)
  into v_count, v_sum
  from jsonb_array_elements(p_allocations) as item(value);

  if v_count <> (
    select count(distinct item.value->>'wallet_id')
    from jsonb_array_elements(p_allocations) as item(value)
  ) then
    raise exception 'Duplicate wallet in allocation batch';
  end if;
  if v_sum <> p_total_minor then
    raise exception 'Allocation total does not match batch total';
  end if;

  for v_allocation in
    select value from jsonb_array_elements(p_allocations) as item(value)
  loop
    v_wallet_id := (v_allocation.value->>'wallet_id')::uuid;
    v_amount_minor := (v_allocation.value->>'amount_minor')::bigint;
    v_transaction_id := (v_allocation.value->>'transaction_id')::uuid;

    if v_amount_minor <= 0 or v_transaction_id is null then
      raise exception 'Invalid allocation';
    end if;

    perform 1
      from public.wallets w
      where w.id = v_wallet_id
        and w.user_id = v_user_id
        and w.archived_at is null
      for update;
    if not found then
      raise exception 'Wallet not found or not available';
    end if;

    insert into public.wallet_balances(wallet_id, currency, amount_minor)
    values (v_wallet_id, p_currency, v_amount_minor)
    on conflict (wallet_id, currency)
    do update set amount_minor = public.wallet_balances.amount_minor + excluded.amount_minor,
                  updated_at = now();

    insert into public.transactions(
      id, batch_id, user_id, wallet_id, type, status, currency, amount_minor
    ) values (
      v_transaction_id, p_batch_id, v_user_id, v_wallet_id,
      'deposit', 'accepted', p_currency, v_amount_minor
    );
  end loop;
end;
$$;

revoke execute on function public.add_money_batch(uuid, text, bigint, jsonb) from public, anon;
grant execute on function public.add_money_batch(uuid, text, bigint, jsonb) to authenticated;

create or replace function public.withdraw_money(
  p_transaction_id uuid,
  p_wallet_id uuid,
  p_currency text,
  p_amount_minor bigint,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_balance bigint;
begin
  if v_user_id is null then raise exception 'Not authenticated'; end if;
  if p_transaction_id is null or p_amount_minor <= 0 then
    raise exception 'Invalid withdrawal';
  end if;

  perform 1
    from public.wallets w
    where w.id = p_wallet_id
      and w.user_id = v_user_id
      and w.archived_at is null
    for update;
  if not found then
    raise exception 'Wallet not found or not available';
  end if;

  select b.amount_minor into v_balance
  from public.wallet_balances b
  where b.wallet_id = p_wallet_id and b.currency = p_currency
  for update;

  if v_balance is null or v_balance < p_amount_minor then
    raise exception 'Insufficient balance';
  end if;

  update public.wallet_balances
  set amount_minor = amount_minor - p_amount_minor,
      updated_at = now()
  where wallet_id = p_wallet_id and currency = p_currency;

  insert into public.transactions(
    id, user_id, wallet_id, type, status, currency, amount_minor, note
  ) values (
    p_transaction_id, v_user_id, p_wallet_id,
    'withdrawal', 'accepted', p_currency, p_amount_minor, p_note
  );
end;
$$;

revoke execute on function public.withdraw_money(uuid, uuid, text, bigint, text) from public, anon;
grant execute on function public.withdraw_money(uuid, uuid, text, bigint, text) to authenticated;
