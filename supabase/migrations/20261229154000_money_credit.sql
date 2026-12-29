create table if not exists public.money_credits (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  person_name text not null check (length(trim(person_name)) between 1 and 120),
  amount numeric(14, 2) not null check (amount > 0),
  credit_date date not null,
  due_date date,
  payment_mode text not null check (
    lower(trim(payment_mode)) in (
      'cash', 'upi', 'bank_transfer', 'card', 'other',
      'sib', 'kotak', 'canara'
    )
  ),
  purpose text not null check (length(trim(purpose)) between 1 and 200),
  notes text check (notes is null or length(notes) <= 2000),
  client_mutation_id uuid,
  deleted_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);

create unique index if not exists money_credits_idempotency_idx
  on public.money_credits (user_id, client_mutation_id)
  where client_mutation_id is not null;

create index if not exists money_credits_user_date_idx
  on public.money_credits (user_id, credit_date desc)
  where deleted_at is null;

create table if not exists public.money_credit_repayments (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  credit_id uuid not null references public.money_credits (id) on delete cascade,
  amount_paid numeric(14, 2) not null check (amount_paid > 0),
  payment_date date not null,
  payment_mode text not null check (
    lower(trim(payment_mode)) in (
      'cash', 'upi', 'bank_transfer', 'card', 'other',
      'sib', 'kotak', 'canara'
    )
  ),
  notes text check (notes is null or length(notes) <= 500),
  client_mutation_id uuid,
  deleted_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);

create unique index if not exists money_credit_repayments_idempotency_idx
  on public.money_credit_repayments (user_id, client_mutation_id)
  where client_mutation_id is not null;

create index if not exists money_credit_repayments_credit_date_idx
  on public.money_credit_repayments (user_id, credit_id, payment_date desc)
  where deleted_at is null;

create trigger set_updated_at
  before update on public.money_credits
  for each row execute function public.set_updated_at();

create trigger set_updated_at
  before update on public.money_credit_repayments
  for each row execute function public.set_updated_at();

alter table public.money_credits enable row level security;
alter table public.money_credit_repayments enable row level security;

create policy money_credits_owner_access on public.money_credits
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy money_credit_repayments_owner_access on public.money_credit_repayments
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

grant select, insert, update on table public.money_credits, public.money_credit_repayments to authenticated;
