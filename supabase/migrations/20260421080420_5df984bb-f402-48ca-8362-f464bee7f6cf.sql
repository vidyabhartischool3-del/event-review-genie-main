-- Replace permissive insert policy with a service-role-only policy.
drop policy if exists "Anyone can claim a review hash" on public.consumed_reviews;

create policy "Only service role can claim a review hash"
  on public.consumed_reviews
  for insert
  to service_role
  with check (true);