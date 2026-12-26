create table if not exists public.upcoming_payments (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  target_month text not null check (target_month ~ '^\d{4}-\d{2}$'),
  purpose text not null check (length(trim(purpose)) between 1 and 200),
  category text not null check (length(trim(category)) between 1 and 80),
  planned_amount numeric(14, 2) not null check (planned_amount > 0),
  paid_amount numeric(14, 2) not null default 0 check (paid_amount >= 0),
  due_date date,
  status text not null default 'pending' check (status in ('pending', 'partial', 'paid')),
  notes text check (notes is null or length(notes) <= 1000),
  deleted_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);

create index if not exists upcoming_payments_user_month_idx
  on public.upcoming_payments (user_id, target_month)
  where deleted_at is null;

create trigger set_updated_at
  before update on public.upcoming_payments
  for each row execute function public.set_updated_at();

alter table public.upcoming_payments enable row level security;

create policy upcoming_payments_owner_access on public.upcoming_payments
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

grant select, insert, update on table public.upcoming_payments to authenticated;
