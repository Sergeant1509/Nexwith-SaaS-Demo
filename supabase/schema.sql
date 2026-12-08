-- Run once in Supabase SQL Editor. No existing data is deleted.
create table if not exists public.nexwith_demo_state (
  id text primary key check (id = 'main'),
  version bigint not null default 0 check (version >= 0),
  state jsonb not null
);
alter table public.nexwith_demo_state enable row level security;
revoke all on table public.nexwith_demo_state from public, anon, authenticated;
grant select, insert, update on table public.nexwith_demo_state to service_role;
notify pgrst, 'reload schema';
