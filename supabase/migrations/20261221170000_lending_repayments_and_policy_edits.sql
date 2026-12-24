alter table public.lending_repayments
  drop constraint if exists lending_repayments_payment_mode_check;

alter table public.lending_repayments
  add constraint lending_repayments_payment_mode_check
  check (
    payment_mode is null
    or lower(trim(payment_mode)) in (
      'cash', 'upi', 'bank_transfer', 'card', 'other',
      'sib', 'kotak', 'canara'
    )
  );

create or replace function public.prevent_lending_overpayment()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  total_lent numeric(14, 2);
  total_received numeric(14, 2);
begin
  if new.deleted_at is not null then
    return new;
  end if;

  select record.amount_lent
    into total_lent
    from public.lending_records as record
   where record.id = new.lending_record_id
     and record.user_id = new.user_id
     and record.deleted_at is null
   for update;

  if not found then
    raise exception 'The lending record for this repayment is unavailable.';
  end if;

  select coalesce(sum(repayment.amount_received), 0)
    into total_received
    from public.lending_repayments as repayment
   where repayment.user_id = new.user_id
     and repayment.lending_record_id = new.lending_record_id
     and repayment.id <> new.id
     and repayment.deleted_at is null;

  if total_received + new.amount_received > total_lent then
    raise exception 'Repayment cannot be greater than the remaining amount.'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

drop trigger if exists lending_repayment_balance_check
  on public.lending_repayments;

create trigger lending_repayment_balance_check
  before insert or update on public.lending_repayments
  for each row
  execute function public.prevent_lending_overpayment();
