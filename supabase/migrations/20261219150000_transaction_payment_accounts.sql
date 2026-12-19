alter table public.finance_transactions
  drop constraint if exists finance_transactions_payment_mode_check;

alter table public.finance_transactions
  add constraint finance_transactions_payment_mode_check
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