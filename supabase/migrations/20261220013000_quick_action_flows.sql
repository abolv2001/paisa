alter table public.savings_transactions
  drop constraint if exists savings_transactions_payment_mode_check;

alter table public.savings_transactions
  add constraint savings_transactions_payment_mode_check
  check (
    payment_mode is null
    or lower(trim(payment_mode)) in (
      'cash', 'upi', 'bank_transfer', 'card', 'other',
      'sib', 'kotak', 'canara'
    )
  );

alter table public.lending_records
  add column if not exists payment_mode text;

alter table public.lending_records
  drop constraint if exists lending_records_payment_mode_check;

alter table public.lending_records
  add constraint lending_records_payment_mode_check
  check (
    payment_mode is null
    or lower(trim(payment_mode)) in (
      'cash', 'upi', 'bank_transfer', 'card', 'other',
      'sib', 'kotak', 'canara'
    )
  );

alter table public.insurance_payments
  drop constraint if exists insurance_payments_payment_mode_check;

alter table public.insurance_payments
  add constraint insurance_payments_payment_mode_check
  check (
    payment_mode is null
    or lower(trim(payment_mode)) in (
      'cash', 'upi', 'bank_transfer', 'card', 'other',
      'sib', 'kotak', 'canara'
    )
  );

alter table public.chitty_payments
  drop constraint if exists chitty_payments_payment_mode_check;

alter table public.chitty_payments
  add constraint chitty_payments_payment_mode_check
  check (
    payment_mode is null
    or lower(trim(payment_mode)) in (
      'cash', 'upi', 'bank_transfer', 'card', 'other',
      'sib', 'kotak', 'canara'
    )
  );

create or replace function public.record_domain_payment_expense(
  p_user_id uuid,
  p_category_name text,
  p_description text,
  p_amount numeric,
  p_payment_date date,
  p_payment_mode text,
  p_notes text,
  p_client_mutation_id uuid
)
returns void
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  expense_category_id uuid;
begin
  if auth.uid() is distinct from p_user_id then
    raise exception 'User does not own this payment.';
  end if;

  insert into public.finance_categories (user_id, category_type, name)
  values (p_user_id, 'expense', p_category_name)
  on conflict (user_id, category_type, (lower(name)))
    where deleted_at is null
    do nothing;

  select category.id
    into expense_category_id
    from public.finance_categories as category
   where category.user_id = p_user_id
     and category.category_type = 'expense'
     and lower(category.name) = lower(p_category_name)
     and category.deleted_at is null;

  if expense_category_id is null then
    raise exception 'Could not create the payment expense category.';
  end if;

  insert into public.finance_transactions (
    user_id,
    category_id,
    transaction_type,
    description,
    amount,
    transaction_date,
    payment_mode,
    notes,
    client_mutation_id
  )
  values (
    p_user_id,
    expense_category_id,
    'expense',
    p_description,
    p_amount,
    p_payment_date,
    lower(trim(p_payment_mode)),
    nullif(trim(p_notes), ''),
    p_client_mutation_id
  );
end;
$$;

create or replace function public.record_insurance_payment_expense()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  policy_name text;
begin
  if new.deleted_at is not null then
    return new;
  end if;

  select policy.policy_name
    into policy_name
    from public.insurance_policies as policy
   where policy.id = new.policy_id
     and policy.user_id = new.user_id
     and policy.deleted_at is null;

  if not found then
    raise exception 'The insurance policy for this payment is unavailable.';
  end if;

  perform public.record_domain_payment_expense(
    new.user_id,
    'Insurance Payment',
    'Insurance - ' || policy_name,
    new.amount,
    new.payment_date,
    new.payment_mode,
    new.transaction_reference,
    new.client_mutation_id
  );

  return new;
end;
$$;

create trigger insurance_payment_expense_entry
  after insert on public.insurance_payments
  for each row
  execute function public.record_insurance_payment_expense();

create or replace function public.record_chitty_payment_expense()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  chitty_name text;
begin
  if new.payment_status <> 'paid' or new.deleted_at is not null then
    return new;
  end if;

  select chitty.name
    into chitty_name
    from public.chitties as chitty
   where chitty.id = new.chitty_id
     and chitty.user_id = new.user_id
     and chitty.deleted_at is null;

  if not found then
    raise exception 'The chitty for this payment is unavailable.';
  end if;

  perform public.record_domain_payment_expense(
    new.user_id,
    'Chitty Payment',
    'Chitty - ' || chitty_name,
    new.amount,
    new.payment_date,
    new.payment_mode,
    new.transaction_reference,
    new.client_mutation_id
  );

  return new;
end;
$$;

create trigger chitty_payment_expense_entry
  after insert on public.chitty_payments
  for each row
  execute function public.record_chitty_payment_expense();
