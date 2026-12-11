/* Sea of Thieves — crew sync tables (run once in the Supabase SQL editor).
   The game only ever appends events and upserts small rows, so two phones can
   fire cannons at the same boss without overwriting each other. */

create table if not exists public.sofs_crew (
  id text primary key,
  name text,
  data jsonb default '{}'::jsonb,
  updated bigint default 0
);

create table if not exists public.sofs_events (
  eid bigint primary key,
  crew_id text not null,
  kind text not null,
  n integer default 0,
  pid text,
  name text,
  voyage_id text,
  t bigint,
  inserted timestamptz default now()
);
create index if not exists sofs_events_crew on public.sofs_events (crew_id, eid);

create table if not exists public.sofs_defenders (
  crew_id text not null,
  voyage_id text not null,
  pid text not null,
  name text,
  cosmetics jsonb default '{}'::jsonb,
  station text default 'port',
  updated bigint default 0,
  primary key (crew_id, voyage_id, pid)
);

alter table public.sofs_crew enable row level security;
alter table public.sofs_events enable row level security;
alter table public.sofs_defenders enable row level security;

/* open read/write for a crew game: every device uses the anon key */
create policy if not exists sofs_crew_all on public.sofs_crew for all using (true) with check (true);
create policy if not exists sofs_events_all on public.sofs_events for all using (true) with check (true);
create policy if not exists sofs_defenders_all on public.sofs_defenders for all using (true) with check (true);
