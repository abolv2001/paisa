create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text check (full_name is null or length(trim(full_name)) between 1 and 120),
  phone text check (phone is null or length(trim(phone)) <= 32),
  currency text not null default 'INR' check (currency = 'INR'),
  timezone text not null default 'Asia/Kolkata',
  theme text not null default 'system' check (theme in ('light', 'dark', 'system')),
  onboarding_completed_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);

create table public.finance_categories (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  category_type text not null check (category_type in ('income', 'expense')),
  name text not null check (length(trim(name)) between 1 and 80),
  deleted_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  unique (user_id, id),
  unique (user_id, id, category_type)
);

create unique index finance_categories_user_type_name_active_idx
  on public.finance_categories (user_id, category_type, lower(name))
  where deleted_at is null;

create table public.savings_accounts (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  account_name text not null check (length(trim(account_name)) between 1 and 120),
  bank_name text check (bank_name is null or length(trim(bank_name)) <= 120),
  account_type text not null check (account_type in ('bank', 'cash', 'other')),
  opening_balance numeric(14, 2) not null default 0 check (opening_balance >= 0),
  status text not null default 'active' check (status in ('active', 'closed')),
  deleted_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  unique (user_id, id)
);

create table public.finance_transactions (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  category_id uuid not null,
  transaction_type text not null check (transaction_type in ('income', 'expense')),
  description text not null check (length(trim(description)) between 1 and 200),
  amount numeric(14, 2) not null check (amount > 0),
  transaction_date date not null,
  payment_mode text check (
    payment_mode is null
    or payment_mode in ('cash', 'upi', 'bank_transfer', 'card', 'other')
  ),
  notes text check (notes is null or length(notes) <= 2000),
  client_mutation_id uuid,
  deleted_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  unique (user_id, id),
  constraint finance_transactions_category_owner_type_fk
    foreign key (user_id, category_id, transaction_type)
    references public.finance_categories (user_id, id, category_type)
);

create unique index finance_transactions_idempotency_idx
  on public.finance_transactions (user_id, client_mutation_id)
  where client_mutation_id is not null;
create index finance_transactions_user_date_idx
  on public.finance_transactions (user_id, transaction_date desc)
  where deleted_at is null;

create table public.savings_transactions (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  account_id uuid not null,
  transaction_type text not null
    check (transaction_type in ('deposit', 'withdrawal', 'interest', 'adjustment')),
  amount numeric(14, 2) not null,
  transaction_date date not null,
  payment_mode text check (
    payment_mode is null
    or payment_mode in ('cash', 'upi', 'bank_transfer', 'card', 'other')
  ),
  reference text check (reference is null or length(reference) <= 160),
  notes text check (notes is null or length(notes) <= 2000),
  client_mutation_id uuid,
  deleted_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  unique (user_id, id),
  constraint savings_transactions_amount_check
    check (
      (transaction_type = 'adjustment' and amount <> 0)
      or (transaction_type <> 'adjustment' and amount > 0)
    ),
  constraint savings_transactions_account_owner_fk
    foreign key (user_id, account_id)
    references public.savings_accounts (user_id, id)
    on delete cascade
);

create unique index savings_transactions_idempotency_idx
  on public.savings_transactions (user_id, client_mutation_id)
  where client_mutation_id is not null;
create index savings_transactions_account_date_idx
  on public.savings_transactions (user_id, account_id, transaction_date desc)
  where deleted_at is null;

create table public.loans (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  loan_type text not null check (
    loan_type in (
      'personal', 'vehicle', 'home', 'gold', 'credit_card',
      'friends_family', 'bank', 'other'
    )
  ),
  lender_name text not null check (length(trim(lender_name)) between 1 and 160),
  account_number text check (account_number is null or length(account_number) <= 80),
  start_date date not null,
  principal_amount numeric(14, 2) not null check (principal_amount > 0),
  annual_interest_rate numeric(7, 4)
    check (annual_interest_rate is null or annual_interest_rate between 0 and 100),
  interest_method text check (interest_method is null or interest_method in ('flat', 'reducing_balance')),
  emi_amount numeric(14, 2) not null default 0 check (emi_amount >= 0),
  emi_due_day smallint check (emi_due_day is null or emi_due_day between 1 and 31),
  total_tenure_months integer not null check (total_tenure_months > 0),
  remaining_tenure_months integer
    check (remaining_tenure_months is null or remaining_tenure_months >= 0),
  end_date date,
  processing_fees numeric(14, 2) not null default 0 check (processing_fees >= 0),
  other_charges numeric(14, 2) not null default 0 check (other_charges >= 0),
  status text not null default 'active' check (status in ('active', 'closed')),
  notes text check (notes is null or length(notes) <= 2000),
  deleted_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  unique (user_id, id),
  check (remaining_tenure_months is null or remaining_tenure_months <= total_tenure_months),
  check (end_date is null or end_date >= start_date),
  check (annual_interest_rate is null or annual_interest_rate = 0 or interest_method is not null)
);

create table public.loan_payments (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  loan_id uuid not null,
  amount numeric(14, 2) not null check (amount > 0),
  principal_paid numeric(14, 2) not null default 0 check (principal_paid >= 0),
  interest_paid numeric(14, 2) not null default 0 check (interest_paid >= 0),
  payment_date date not null,
  payment_mode text check (
    payment_mode is null
    or payment_mode in ('cash', 'upi', 'bank_transfer', 'card', 'other')
  ),
  transaction_reference text check (
    transaction_reference is null or length(transaction_reference) <= 160
  ),
  payment_status text not null default 'paid'
    check (payment_status in ('paid', 'pending', 'failed')),
  client_mutation_id uuid,
  deleted_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  unique (user_id, id),
  check (principal_paid + interest_paid <= amount),
  constraint loan_payments_loan_owner_fk
    foreign key (user_id, loan_id)
    references public.loans (user_id, id)
    on delete cascade
);

create unique index loan_payments_idempotency_idx
  on public.loan_payments (user_id, client_mutation_id)
  where client_mutation_id is not null;
create index loan_payments_loan_date_idx
  on public.loan_payments (user_id, loan_id, payment_date desc)
  where deleted_at is null;

create table public.loan_balance_adjustments (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  loan_id uuid not null,
  balance_delta numeric(14, 2) not null check (balance_delta <> 0),
  adjustment_date date not null,
  reason text not null check (length(trim(reason)) between 1 and 500),
  deleted_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  unique (user_id, id),
  constraint loan_adjustments_loan_owner_fk
    foreign key (user_id, loan_id)
    references public.loans (user_id, id)
    on delete cascade
);

create table public.chitties (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 120),
  total_amount numeric(14, 2) not null check (total_amount > 0),
  monthly_installment numeric(14, 2) not null check (monthly_installment > 0),
  total_tenure_months integer not null check (total_tenure_months > 0),
  start_date date not null,
  end_date date not null,
  due_day smallint not null check (due_day between 1 and 31),
  prize_amount numeric(14, 2) check (prize_amount is null or prize_amount >= 0),
  prize_received_date date,
  commission_or_discount numeric(14, 2) not null default 0
    check (commission_or_discount >= 0),
  other_deductions numeric(14, 2) not null default 0 check (other_deductions >= 0),
  status text not null default 'active' check (status in ('active', 'completed')),
  notes text check (notes is null or length(notes) <= 2000),
  deleted_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  unique (user_id, id),
  check (end_date >= start_date),
  check (prize_received_date is null or prize_amount is not null)
);

create table public.chitty_payments (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  chitty_id uuid not null,
  amount numeric(14, 2) not null check (amount > 0),
  payment_date date not null,
  payment_mode text check (
    payment_mode is null
    or payment_mode in ('cash', 'upi', 'bank_transfer', 'card', 'other')
  ),
  transaction_reference text check (
    transaction_reference is null or length(transaction_reference) <= 160
  ),
  payment_status text not null default 'paid'
    check (payment_status in ('paid', 'pending', 'failed')),
  client_mutation_id uuid,
  deleted_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  unique (user_id, id),
  constraint chitty_payments_chitty_owner_fk
    foreign key (user_id, chitty_id)
    references public.chitties (user_id, id)
    on delete cascade
);

create unique index chitty_payments_idempotency_idx
  on public.chitty_payments (user_id, client_mutation_id)
  where client_mutation_id is not null;
create index chitty_payments_chitty_date_idx
  on public.chitty_payments (user_id, chitty_id, payment_date desc)
  where deleted_at is null;

create table public.lending_people (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 120),
  contact_number text check (contact_number is null or length(contact_number) <= 32),
  notes text check (notes is null or length(notes) <= 2000),
  deleted_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  unique (user_id, id)
);

create table public.lending_records (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  person_id uuid not null,
  amount_lent numeric(14, 2) not null check (amount_lent > 0),
  lent_date date not null,
  expected_return_date date,
  notes text check (notes is null or length(notes) <= 2000),
  client_mutation_id uuid,
  deleted_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  unique (user_id, id),
  constraint lending_records_person_owner_fk
    foreign key (user_id, person_id)
    references public.lending_people (user_id, id)
    on delete cascade
);

create unique index lending_records_idempotency_idx
  on public.lending_records (user_id, client_mutation_id)
  where client_mutation_id is not null;

create table public.lending_repayments (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  lending_record_id uuid not null,
  amount_received numeric(14, 2) not null check (amount_received > 0),
  payment_date date not null,
  payment_mode text check (
    payment_mode is null
    or payment_mode in ('cash', 'upi', 'bank_transfer', 'card', 'other')
  ),
  transaction_reference text check (
    transaction_reference is null or length(transaction_reference) <= 160
  ),
  client_mutation_id uuid,
  deleted_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  unique (user_id, id),
  constraint lending_repayments_record_owner_fk
    foreign key (user_id, lending_record_id)
    references public.lending_records (user_id, id)
    on delete cascade
);

create unique index lending_repayments_idempotency_idx
  on public.lending_repayments (user_id, client_mutation_id)
  where client_mutation_id is not null;
create index lending_repayments_record_date_idx
  on public.lending_repayments (user_id, lending_record_id, payment_date desc)
  where deleted_at is null;

create table public.insurance_policies (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  policy_type text not null check (policy_type in ('health', 'life', 'vehicle', 'other')),
  policy_name text not null check (length(trim(policy_name)) between 1 and 160),
  company_name text not null check (length(trim(company_name)) between 1 and 160),
  policy_number text check (policy_number is null or length(policy_number) <= 100),
  coverage_amount numeric(14, 2) check (coverage_amount is null or coverage_amount >= 0),
  premium_amount numeric(14, 2) not null check (premium_amount > 0),
  premium_frequency text not null
    check (premium_frequency in ('monthly', 'quarterly', 'half_yearly', 'yearly')),
  start_date date not null,
  renewal_date date,
  nominee_details text check (nominee_details is null or length(nominee_details) <= 500),
  status text not null default 'active' check (status in ('active', 'expired')),
  notes text check (notes is null or length(notes) <= 2000),
  deleted_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  unique (user_id, id),
  check (renewal_date is null or renewal_date >= start_date)
);

create table public.insurance_payments (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  policy_id uuid not null,
  amount numeric(14, 2) not null check (amount > 0),
  payment_date date not null,
  payment_mode text check (
    payment_mode is null
    or payment_mode in ('cash', 'upi', 'bank_transfer', 'card', 'other')
  ),
  transaction_reference text check (
    transaction_reference is null or length(transaction_reference) <= 160
  ),
  client_mutation_id uuid,
  deleted_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  unique (user_id, id),
  constraint insurance_payments_policy_owner_fk
    foreign key (user_id, policy_id)
    references public.insurance_policies (user_id, id)
    on delete cascade
);

create unique index insurance_payments_idempotency_idx
  on public.insurance_payments (user_id, client_mutation_id)
  where client_mutation_id is not null;
create index insurance_payments_policy_date_idx
  on public.insurance_payments (user_id, policy_id, payment_date desc)
  where deleted_at is null;

create table public.recurring_transactions (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  category_id uuid not null,
  transaction_type text not null check (transaction_type in ('income', 'expense')),
  description text not null check (length(trim(description)) between 1 and 200),
  amount numeric(14, 2) not null check (amount > 0),
  frequency text not null check (frequency in ('daily', 'weekly', 'monthly', 'yearly')),
  start_date date not null,
  end_date date,
  status text not null default 'active' check (status in ('active', 'paused', 'cancelled')),
  next_occurrence date,
  payment_mode text check (
    payment_mode is null
    or payment_mode in ('cash', 'upi', 'bank_transfer', 'card', 'other')
  ),
  notes text check (notes is null or length(notes) <= 2000),
  deleted_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  unique (user_id, id),
  constraint recurring_transactions_category_owner_type_fk
    foreign key (user_id, category_id, transaction_type)
    references public.finance_categories (user_id, id, category_type),
  check (end_date is null or end_date >= start_date)
);

create index recurring_transactions_user_status_idx
  on public.recurring_transactions (user_id, status)
  where deleted_at is null;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.create_profile_for_new_user();

insert into public.profiles (id)
select id from auth.users
on conflict (id) do nothing;

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'profiles',
    'finance_categories',
    'savings_accounts',
    'finance_transactions',
    'savings_transactions',
    'loans',
    'loan_payments',
    'loan_balance_adjustments',
    'chitties',
    'chitty_payments',
    'lending_people',
    'lending_records',
    'lending_repayments',
    'insurance_policies',
    'insurance_payments',
    'recurring_transactions'
  ]
  loop
    execute pg_catalog.format(
      'create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()',
      table_name
    );
  end loop;
end;
$$;

alter table public.profiles enable row level security;
alter table public.finance_categories enable row level security;
alter table public.savings_accounts enable row level security;
alter table public.finance_transactions enable row level security;
alter table public.savings_transactions enable row level security;
alter table public.loans enable row level security;
alter table public.loan_payments enable row level security;
alter table public.loan_balance_adjustments enable row level security;
alter table public.chitties enable row level security;
alter table public.chitty_payments enable row level security;
alter table public.lending_people enable row level security;
alter table public.lending_records enable row level security;
alter table public.lending_repayments enable row level security;
alter table public.insurance_policies enable row level security;
alter table public.insurance_payments enable row level security;
alter table public.recurring_transactions enable row level security;

create policy profiles_owner_access on public.profiles
  for all to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy finance_categories_owner_access on public.finance_categories
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy savings_accounts_owner_access on public.savings_accounts
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy finance_transactions_owner_access on public.finance_transactions
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy savings_transactions_owner_access on public.savings_transactions
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy loans_owner_access on public.loans
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy loan_payments_owner_access on public.loan_payments
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy loan_adjustments_owner_access on public.loan_balance_adjustments
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy chitties_owner_access on public.chitties
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy chitty_payments_owner_access on public.chitty_payments
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy lending_people_owner_access on public.lending_people
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy lending_records_owner_access on public.lending_records
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy lending_repayments_owner_access on public.lending_repayments
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy insurance_policies_owner_access on public.insurance_policies
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy insurance_payments_owner_access on public.insurance_payments
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy recurring_transactions_owner_access on public.recurring_transactions
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on function public.create_profile_for_new_user() from public, anon, authenticated;

comment on table public.finance_transactions is
  'Income and expense ledger. Store monetary values as NUMERIC; never use floating point.';
comment on table public.savings_transactions is
  'Savings ledger; adjustment amounts may be signed. Current balances are derived, not stored.';
comment on table public.loan_balance_adjustments is
  'Auditable signed corrections to a loan balance; do not overwrite calculated payment history.';

create view public.savings_account_balances
with (security_invoker = true)
as
select
  account.id,
  account.user_id,
  account.account_name,
  account.bank_name,
  account.account_type,
  account.status,
  account.opening_balance
    + coalesce(
        sum(
          case
            when movement.transaction_type = 'withdrawal' then -movement.amount
            else movement.amount
          end
        ),
        0
      ) as current_balance
from public.savings_accounts as account
left join public.savings_transactions as movement
  on movement.user_id = account.user_id
  and movement.account_id = account.id
  and movement.deleted_at is null
where account.deleted_at is null
group by account.id;

create view public.loan_balances
with (security_invoker = true)
as
select
  loan.id,
  loan.user_id,
  loan.principal_amount
    - coalesce(payments.principal_paid, 0)
    + coalesce(adjustments.balance_delta, 0) as outstanding_balance
from public.loans as loan
left join lateral (
  select sum(payment.principal_paid) as principal_paid
  from public.loan_payments as payment
  where payment.user_id = loan.user_id
    and payment.loan_id = loan.id
    and payment.payment_status = 'paid'
    and payment.deleted_at is null
) as payments on true
left join lateral (
  select sum(adjustment.balance_delta) as balance_delta
  from public.loan_balance_adjustments as adjustment
  where adjustment.user_id = loan.user_id
    and adjustment.loan_id = loan.id
    and adjustment.deleted_at is null
) as adjustments on true
where loan.deleted_at is null;

create view public.lending_record_balances
with (security_invoker = true)
as
select
  record.id,
  record.user_id,
  record.person_id,
  record.amount_lent
    - coalesce(repayments.amount_received, 0) as outstanding_balance
from public.lending_records as record
left join lateral (
  select sum(repayment.amount_received) as amount_received
  from public.lending_repayments as repayment
  where repayment.user_id = record.user_id
    and repayment.lending_record_id = record.id
    and repayment.deleted_at is null
) as repayments on true
where record.deleted_at is null;

revoke all on public.savings_account_balances,
  public.loan_balances,
  public.lending_record_balances
from public, anon;
grant select on public.savings_account_balances,
  public.loan_balances,
  public.lending_record_balances
to authenticated;

revoke all on table
  public.profiles,
  public.finance_categories,
  public.savings_accounts,
  public.finance_transactions,
  public.savings_transactions,
  public.loans,
  public.loan_payments,
  public.loan_balance_adjustments,
  public.chitties,
  public.chitty_payments,
  public.lending_people,
  public.lending_records,
  public.lending_repayments,
  public.insurance_policies,
  public.insurance_payments,
  public.recurring_transactions
from public, anon, authenticated;

grant select, insert, update on table
  public.profiles,
  public.finance_categories,
  public.savings_accounts,
  public.finance_transactions,
  public.savings_transactions,
  public.loans,
  public.loan_payments,
  public.loan_balance_adjustments,
  public.chitties,
  public.chitty_payments,
  public.lending_people,
  public.lending_records,
  public.lending_repayments,
  public.insurance_policies,
  public.insurance_payments,
  public.recurring_transactions
to authenticated;

revoke all on function public.set_updated_at() from public, anon, authenticated;
grant usage on schema public to authenticated;
