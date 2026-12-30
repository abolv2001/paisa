alter table public.finance_transactions
  drop constraint if exists finance_transactions_payment_mode_check;
alter table public.finance_transactions
  add constraint finance_transactions_payment_mode_check
  check (payment_mode is null or length(trim(payment_mode)) between 1 and 40);

alter table public.loan_payments
  drop constraint if exists loan_payments_payment_mode_check;
alter table public.loan_payments
  add constraint loan_payments_payment_mode_check
  check (payment_mode is null or length(trim(payment_mode)) between 1 and 40);

alter table public.savings_transactions
  drop constraint if exists savings_transactions_payment_mode_check;
alter table public.savings_transactions
  add constraint savings_transactions_payment_mode_check
  check (payment_mode is null or length(trim(payment_mode)) between 1 and 40);

alter table public.lending_records
  drop constraint if exists lending_records_payment_mode_check;
alter table public.lending_records
  add constraint lending_records_payment_mode_check
  check (payment_mode is null or length(trim(payment_mode)) between 1 and 40);

alter table public.lending_repayments
  drop constraint if exists lending_repayments_payment_mode_check;
alter table public.lending_repayments
  add constraint lending_repayments_payment_mode_check
  check (payment_mode is null or length(trim(payment_mode)) between 1 and 40);

alter table public.insurance_payments
  drop constraint if exists insurance_payments_payment_mode_check;
alter table public.insurance_payments
  add constraint insurance_payments_payment_mode_check
  check (payment_mode is null or length(trim(payment_mode)) between 1 and 40);

alter table public.chitty_payments
  drop constraint if exists chitty_payments_payment_mode_check;
alter table public.chitty_payments
  add constraint chitty_payments_payment_mode_check
  check (payment_mode is null or length(trim(payment_mode)) between 1 and 40);

do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'account_transfers'
  ) then
    alter table public.account_transfers
      drop constraint if exists account_transfers_from_mode_check;
    alter table public.account_transfers
      drop constraint if exists account_transfers_to_mode_check;
    alter table public.account_transfers
      add constraint account_transfers_from_mode_check
      check (length(trim(from_mode)) between 1 and 40);
    alter table public.account_transfers
      add constraint account_transfers_to_mode_check
      check (length(trim(to_mode)) between 1 and 40);
  end if;

  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'money_credits'
  ) then
    alter table public.money_credits
      drop constraint if exists money_credits_payment_mode_check;
    alter table public.money_credits
      add constraint money_credits_payment_mode_check
      check (length(trim(payment_mode)) between 1 and 40);
  end if;

  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'money_credit_repayments'
  ) then
    alter table public.money_credit_repayments
      drop constraint if exists money_credit_repayments_payment_mode_check;
    alter table public.money_credit_repayments
      add constraint money_credit_repayments_payment_mode_check
      check (length(trim(payment_mode)) between 1 and 40);
  end if;
end
$$;
