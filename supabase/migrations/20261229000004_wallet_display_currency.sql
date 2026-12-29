alter table public.wallets
  add column if not exists display_currency text;

update public.wallets
set display_currency = coalesce(target_currency, 'EGP')
where display_currency is null;

alter table public.wallets
  alter column display_currency set default 'EGP',
  alter column display_currency set not null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'wallets_display_currency_fkey'
  ) then
    alter table public.wallets
      add constraint wallets_display_currency_fkey
      foreign key (display_currency) references public.currencies(code);
  end if;
end;
$$;
