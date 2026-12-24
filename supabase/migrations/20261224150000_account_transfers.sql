create table if not exists public.account_transfers (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  from_mode text not null check (
    lower(trim(from_mode)) in ('sib', 'kotak', 'canara', 'cash')
  ),
  to_mode text not null check (
    lower(trim(to_mode)) in ('sib', 'kotak', 'canara', 'cash')
  ),
  amount numeric(14, 2) not null check (amount > 0),
  transfer_date date not null,
  description text not null check (length(trim(description)) between 1 and 200),
  notes text check (notes is null or length(notes) <= 2000),
  client_mutation_id uuid,
  deleted_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint account_transfers_distinct_modes_check
    check (lower(trim(from_mode)) <> lower(trim(to_mode)))
);

create unique index if not exists account_transfers_idempotency_idx
  on public.account_transfers (user_id, client_mutation_id)
  where client_mutation_id is not null;

create index if not exists account_transfers_user_date_idx
  on public.account_transfers (user_id, transfer_date desc)
  where deleted_at is null;

create trigger set_updated_at
  before update on public.account_transfers
  for each row execute function public.set_updated_at();

alter table public.account_transfers enable row level security;

create policy account_transfers_owner_access on public.account_transfers
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
