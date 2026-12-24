alter table public.insurance_policies
  add column maturity_date date,
  add column maturity_amount numeric(14, 2)
    check (maturity_amount is null or maturity_amount >= 0),
  add column paid_before_tracking numeric(14, 2) not null default 0
    check (paid_before_tracking >= 0),
  add constraint insurance_policies_maturity_date_check
    check (maturity_date is null or maturity_date > start_date);
