-- Shared, append-only ledger of consumed review fingerprints.
create table public.consumed_reviews (
  hash text primary key,
  category text not null,
  created_at timestamptz not null default now()
);

create index consumed_reviews_created_at_idx on public.consumed_reviews (created_at desc);

alter table public.consumed_reviews enable row level security;

-- Anyone (including anonymous app users) may read the ledger to check uniqueness.
create policy "Anyone can read consumed reviews"
  on public.consumed_reviews
  for select
  using (true);

-- Anyone may insert a new hash (atomic claim). Duplicates are blocked by the
-- primary key, which is exactly the global-uniqueness guarantee we want.
create policy "Anyone can claim a review hash"
  on public.consumed_reviews
  for insert
  with check (true);

-- No update or delete policies => updates and deletes are denied for everyone.