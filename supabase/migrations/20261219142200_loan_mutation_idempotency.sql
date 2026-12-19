alter table public.loans
  add column client_mutation_id uuid;

create unique index loans_idempotency_idx
  on public.loans (user_id, client_mutation_id)
  where client_mutation_id is not null;
