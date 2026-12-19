alter table public.loan_payments
  drop constraint if exists loan_payments_payment_mode_check;

alter table public.loan_payments
  add constraint loan_payments_payment_mode_check
  check (
    payment_mode is null
    or lower(trim(payment_mode)) in (
      'cash',
      'upi',
      'bank_transfer',
      'card',
      'other',
      'sib',
      'kotak',
      'canara'
    )
  );

create or replace function public.record_loan_payment_expense()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  expense_category_id uuid;
  lender text;
begin
  if new.payment_status <> 'paid' or new.deleted_at is not null then
    return new;
  end if;

  select loan.lender_name
    into lender
    from public.loans as loan
   where loan.id = new.loan_id
     and loan.user_id = new.user_id
     and loan.deleted_at is null;

  if not found then
    raise exception 'The loan for this payment is unavailable.';
  end if;

  insert into public.finance_categories (user_id, category_type, name)
  values (new.user_id, 'expense', 'Loan Payment')
  on conflict (user_id, category_type, (lower(name)))
    where deleted_at is null
    do nothing;

  select category.id
    into expense_category_id
    from public.finance_categories as category
   where category.user_id = new.user_id
     and category.category_type = 'expense'
     and lower(category.name) = lower('Loan Payment')
     and category.deleted_at is null;

  if expense_category_id is null then
    raise exception 'Could not create the loan payment expense category.';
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
    new.user_id,
    expense_category_id,
    'expense',
    'EMI payment - ' || lender,
    new.amount,
    new.payment_date,
    lower(trim(new.payment_mode)),
    nullif(trim(new.transaction_reference), ''),
    new.client_mutation_id
  );

  update public.loans
     set remaining_tenure_months = greatest(coalesce(remaining_tenure_months, 0) - 1, 0),
         status = case
           when greatest(coalesce(remaining_tenure_months, 0) - 1, 0) = 0 then 'closed'
           else 'active'
         end
   where id = new.loan_id
     and user_id = new.user_id
     and deleted_at is null;

  if not found then
    raise exception 'The loan for this payment is unavailable.';
  end if;

  return new;
end;
$$;

create trigger loan_payment_expense_entry
  after insert on public.loan_payments
  for each row
  execute function public.record_loan_payment_expense();
