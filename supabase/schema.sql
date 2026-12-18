-- Keg Lords — Supabase schema (run once in the SQL editor; safe to re-run).
--
-- Model
--   kl_profiles        one row per Supabase Auth user: personal wallet + cloud save
--   kl_worlds          a shared crew world (invite code, hoard, tavern tier, kit)
--   kl_world_members   up to 4 pirates per world, with their published voyage/ship
--   kl_world_events    append-only logbook / First Mate / tailwind events
--   kl_active_battles  authoritative boss + sloop HP and defenders for one SOS
--
-- Every table has RLS on. Only authenticated members of a world can read it.
-- Anything that must be atomic (join cap, hoard credit, battle resolution) goes
-- through a SECURITY DEFINER function that re-checks membership with auth.uid().
-- PostgreSQL has no CREATE POLICY IF NOT EXISTS, so every policy is
-- DROP POLICY IF EXISTS ...; CREATE POLICY ...;

-- ============================================================ tables

create table if not exists public.kl_profiles (
  user_id       uuid primary key references auth.users (id) on delete cascade,
  display_name  text not null default 'CAPTAIN',
  personal_gold bigint not null default 0 check (personal_gold >= 0),
  wallet        jsonb not null default '{}'::jsonb,   -- personalGold, cosmetics, shipUpgrades, factionXp
  save          jsonb,                                -- keg_lords.save.v2 snapshot
  rev           integer not null default 1,           -- optimistic-concurrency counter
  updated_at    timestamptz not null default now()
);

create table if not exists public.kl_worlds (
  id           uuid primary key default gen_random_uuid(),
  name         text not null default 'Keg Lords' check (char_length(name) between 1 and 32),
  invite_code  text not null unique check (invite_code ~ '^[A-Z0-9]{6}$'),
  founder_id   uuid not null references auth.users (id) on delete cascade,
  hoard        bigint not null default 0 check (hoard >= 0),      -- shared Crew Hoard
  hoard_tier   integer not null default 1 check (hoard_tier between 1 and 3), -- Glorious Sea Dog (K-11)
  kit          jsonb not null default '{}'::jsonb,
  reset_epoch  bigint not null default 0,                       -- creator-reset tombstone for crew sync
  max_members  integer not null default 4 check (max_members between 1 and 4),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
alter table public.kl_worlds add column if not exists reset_epoch bigint not null default 0;

create table if not exists public.kl_world_members (
  world_id    uuid not null references public.kl_worlds (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  pirate_name text not null default 'CAPTAIN' check (char_length(pirate_name) between 1 and 24),
  cosmetics   jsonb not null default '{}'::jsonb,
  voyage      jsonb,                                  -- the owner's published voyage (First Mate boards this)
  ship        jsonb,                                  -- {x,y,angle} last published sloop position
  joined_at   timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  primary key (world_id, user_id)
);
create index if not exists kl_world_members_user on public.kl_world_members (user_id);

create table if not exists public.kl_world_events (
  id          bigint generated always as identity primary key,   -- server-issued, never collides
  world_id    uuid not null references public.kl_worlds (id) on delete cascade,
  client_uid  uuid not null default gen_random_uuid(),           -- lets a phone recognise its own echo
  dedupe_key  text,                                              -- deterministic key, e.g. resolve:<battle>
  user_id     uuid,
  kind        text not null,
  n           integer not null default 0,
  name        text,
  voyage_id   text,
  payload     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  unique (world_id, client_uid)
);
create unique index if not exists kl_world_events_dedupe
  on public.kl_world_events (world_id, dedupe_key) where dedupe_key is not null;
create index if not exists kl_world_events_cursor on public.kl_world_events (world_id, id);

create table if not exists public.kl_active_battles (
  id               uuid primary key default gen_random_uuid(),
  world_id         uuid not null references public.kl_worlds (id) on delete cascade,
  voyage_id        text not null,
  owner_id         uuid not null references auth.users (id) on delete cascade,
  encounter_type   text not null check (encounter_type in ('skelly_sloop', 'megalodon', 'kraken', 'cap_gilded', 'cap_shadow', 'cap_ashen')),
  boss_hp          integer not null check (boss_hp >= 0),
  max_boss_hp      integer not null check (max_boss_hp > 0),
  sloop_hp         integer not null check (sloop_hp >= 0),
  max_sloop_hp     integer not null check (max_sloop_hp > 0),
  active_defenders jsonb not null default '[]'::jsonb,           -- [{pid,name,cosmetics,station,last}]
  status           text not null default 'active' check (status in ('active', 'resolved')),
  result           text check (result in ('win', 'loss')),
  resolved_by      uuid,
  resolved_at      timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (world_id, voyage_id)
);
create index if not exists kl_active_battles_world on public.kl_active_battles (world_id, status);
-- widen an existing battle table from the original three encounter types
alter table public.kl_active_battles drop constraint if exists kl_active_battles_encounter_type_check;
alter table public.kl_active_battles add constraint kl_active_battles_encounter_type_check
  check (encounter_type in ('skelly_sloop', 'megalodon', 'kraken', 'cap_gilded', 'cap_shadow', 'cap_ashen'));

-- ============================================================ helpers

create or replace function public.kl_is_member(w uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.kl_world_members m where m.world_id = w and m.user_id = auth.uid()
  );
$$;

create or replace function public.kl_gen_code()
returns text
language plpgsql volatile
set search_path = public
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';  -- no I, O, 0, 1
  code text;
  i integer;
begin
  loop
    code := '';
    for i in 1..6 loop
      code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::integer, 1);
    end loop;
    exit when not exists (select 1 from public.kl_worlds w where w.invite_code = code);
  end loop;
  return code;
end;
$$;

create or replace function public.kl_world_json(w public.kl_worlds)
returns jsonb
language sql immutable
set search_path = public
as $$
  select jsonb_build_object(
    'id', w.id, 'name', w.name, 'invite_code', w.invite_code, 'founder_id', w.founder_id,
    'hoard', w.hoard, 'hoard_tier', w.hoard_tier, 'kit', w.kit, 'reset_epoch', w.reset_epoch, 'max_members', w.max_members
  );
$$;

-- ============================================================ row level security

alter table public.kl_profiles       enable row level security;
alter table public.kl_worlds         enable row level security;
alter table public.kl_world_members  enable row level security;
alter table public.kl_world_events   enable row level security;
alter table public.kl_active_battles enable row level security;

-- tables are locked down first, then exactly what the app needs is granted back
revoke all on public.kl_profiles, public.kl_worlds, public.kl_world_members,
              public.kl_world_events, public.kl_active_battles from anon, authenticated;
grant select on public.kl_profiles, public.kl_worlds, public.kl_active_battles to authenticated;
grant select, delete on public.kl_world_members to authenticated;
grant update (pirate_name, cosmetics, voyage, ship, updated_at) on public.kl_world_members to authenticated;
grant select, insert on public.kl_world_events to authenticated;

-- profiles: your own row, read-only here (writes go through kl_save_profile)
drop policy if exists kl_profiles_select_own on public.kl_profiles;
create policy kl_profiles_select_own on public.kl_profiles
  for select to authenticated using (user_id = auth.uid());

-- worlds: members only (create/join/hoard changes are RPC only)
drop policy if exists kl_worlds_select_member on public.kl_worlds;
create policy kl_worlds_select_member on public.kl_worlds
  for select to authenticated using (public.kl_is_member(id));

-- members: see your crew; edit or leave only your own row (world_id/user_id are not updatable)
drop policy if exists kl_members_select_crew on public.kl_world_members;
create policy kl_members_select_crew on public.kl_world_members
  for select to authenticated using (public.kl_is_member(world_id));

drop policy if exists kl_members_update_self on public.kl_world_members;
create policy kl_members_update_self on public.kl_world_members
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists kl_members_delete_self on public.kl_world_members;
create policy kl_members_delete_self on public.kl_world_members
  for delete to authenticated using (user_id = auth.uid());

-- events: members read the logbook; members append their own First Mate / tailwind / log lines.
-- Hoard and victory events are written only by the SECURITY DEFINER functions below.
drop policy if exists kl_events_select_member on public.kl_world_events;
create policy kl_events_select_member on public.kl_world_events
  for select to authenticated using (public.kl_is_member(world_id));

drop policy if exists kl_events_insert_member on public.kl_world_events;
create policy kl_events_insert_member on public.kl_world_events
  for insert to authenticated
  with check (
    public.kl_is_member(world_id)
    and user_id = auth.uid()
    and kind in ('log', 'mate_offer', 'mate_board', 'mate_leave', 'tailwind', 'sos')
    and dedupe_key is null
  );

-- active battles: members read; every write is an RPC
drop policy if exists kl_battles_select_member on public.kl_active_battles;
create policy kl_battles_select_member on public.kl_active_battles
  for select to authenticated using (public.kl_is_member(world_id));

-- ============================================================ RPC: profile

create or replace function public.kl_save_profile(
  p_name text, p_wallet jsonb, p_save jsonb, p_base_rev integer, p_force boolean default false
) returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  cur public.kl_profiles;
  gold bigint := greatest(0, coalesce((p_wallet ->> 'personalGold')::bigint, 0));
begin
  if uid is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  if octet_length(coalesce(p_save::text, '')) > 600000 then raise exception 'SAVE_TOO_LARGE'; end if;

  select * into cur from public.kl_profiles where user_id = uid for update;
  if not found then
    insert into public.kl_profiles (user_id, display_name, personal_gold, wallet, save)
    values (uid, left(coalesce(nullif(trim(p_name), ''), 'CAPTAIN'), 24), gold, coalesce(p_wallet, '{}'), p_save)
    returning * into cur;
    return jsonb_build_object('ok', true, 'rev', cur.rev);
  end if;

  if cur.rev <> p_base_rev and not p_force then
    return jsonb_build_object('ok', false, 'conflict', true, 'rev', cur.rev,
      'profile', jsonb_build_object('display_name', cur.display_name, 'wallet', cur.wallet,
                                    'save', cur.save, 'rev', cur.rev, 'updated_at', cur.updated_at));
  end if;

  update public.kl_profiles
     set display_name = left(coalesce(nullif(trim(p_name), ''), display_name), 24),
         personal_gold = gold, wallet = coalesce(p_wallet, '{}'), save = p_save,
         rev = cur.rev + 1, updated_at = now()
   where user_id = uid
  returning * into cur;
  return jsonb_build_object('ok', true, 'rev', cur.rev);
end;
$$;

-- ============================================================ RPC: worlds

create or replace function public.kl_create_world(
  p_name text default 'Keg Lords', p_pirate text default 'CAPTAIN', p_cosmetics jsonb default '{}',
  p_hoard bigint default 0, p_tier integer default 1, p_kit jsonb default '{}'
) returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  w public.kl_worlds;
begin
  if uid is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  if (select count(*) from public.kl_world_members where user_id = uid) >= 8 then
    raise exception 'TOO_MANY_WORLDS';
  end if;
  insert into public.kl_worlds (name, invite_code, founder_id, hoard, hoard_tier, kit)
  values (left(coalesce(nullif(trim(p_name), ''), 'Keg Lords'), 32), public.kl_gen_code(), uid,
          least(greatest(coalesce(p_hoard, 0), 0), 1000000), least(greatest(coalesce(p_tier, 1), 1), 3),
          coalesce(p_kit, '{}'))
  returning * into w;
  insert into public.kl_world_members (world_id, user_id, pirate_name, cosmetics)
  values (w.id, uid, left(coalesce(nullif(trim(p_pirate), ''), 'CAPTAIN'), 24), coalesce(p_cosmetics, '{}'));
  insert into public.kl_world_events (world_id, user_id, kind, name, payload)
  values (w.id, uid, 'log', p_pirate,
          jsonb_build_object('text', upper(left(coalesce(nullif(trim(p_pirate), ''), 'CAPTAIN'), 24))
            || ' FOUNDED ' || upper(w.name) || '. THE TAVERN LOGBOOK IS OPEN.'));
  return public.kl_world_json(w);
end;
$$;

create or replace function public.kl_join_world(
  p_code text, p_pirate text default 'CAPTAIN', p_cosmetics jsonb default '{}'
) returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  w public.kl_worlds;
  cnt integer;
  nm text := left(coalesce(nullif(trim(p_pirate), ''), 'CAPTAIN'), 24);
begin
  if uid is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  -- the row lock serialises simultaneous joins, so the 4-pirate cap cannot be raced past
  select * into w from public.kl_worlds where invite_code = upper(trim(p_code)) for update;
  if not found then raise exception 'WORLD_NOT_FOUND'; end if;

  if exists (select 1 from public.kl_world_members where world_id = w.id and user_id = uid) then
    update public.kl_world_members set pirate_name = nm, cosmetics = coalesce(p_cosmetics, cosmetics), updated_at = now()
     where world_id = w.id and user_id = uid;
    return public.kl_world_json(w) || jsonb_build_object('already', true);
  end if;

  select count(*) into cnt from public.kl_world_members where world_id = w.id;
  if cnt >= w.max_members then raise exception 'WORLD_FULL'; end if;
  if (select count(*) from public.kl_world_members where user_id = uid) >= 8 then
    raise exception 'TOO_MANY_WORLDS';
  end if;

  insert into public.kl_world_members (world_id, user_id, pirate_name, cosmetics)
  values (w.id, uid, nm, coalesce(p_cosmetics, '{}'));
  insert into public.kl_world_events (world_id, user_id, kind, name, payload)
  values (w.id, uid, 'log', nm, jsonb_build_object('text', upper(nm) || ' JOINED THE CREW. ' || (cnt + 1) || ' OF ' || w.max_members || ' BERTHS FILLED.'));
  return public.kl_world_json(w);
end;
$$;

create or replace function public.kl_leave_world(p_world uuid)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  delete from public.kl_world_members where world_id = p_world and user_id = uid;
  -- an empty world has no one left who can read it: tidy it away
  delete from public.kl_worlds w where w.id = p_world
    and not exists (select 1 from public.kl_world_members m where m.world_id = w.id);
  return jsonb_build_object('ok', true);
end;
$$;

-- invoker rights on purpose: RLS decides what the caller may see
create or replace function public.kl_my_worlds()
returns jsonb
language sql stable
set search_path = public
as $$
  select coalesce(jsonb_agg(public.kl_world_json(w) || jsonb_build_object(
           'members', (select count(*) from public.kl_world_members m2 where m2.world_id = w.id),
           'pirate_name', m.pirate_name) order by m.joined_at), '[]'::jsonb)
    from public.kl_world_members m
    join public.kl_worlds w on w.id = m.world_id
   where m.user_id = auth.uid();
$$;

-- One poll = one round trip: world, crew, battles and every event after the cursor.
-- The client asks from (cursor - overlap) and drops ids it has processed, so a
-- late-committing lower id is never skipped.
create or replace function public.kl_world_state(p_world uuid, p_since bigint default 0)
returns jsonb
language sql stable
set search_path = public
as $$
  select jsonb_build_object(
    'world', (select public.kl_world_json(w) from public.kl_worlds w where w.id = p_world),
    'members', (select coalesce(jsonb_agg(jsonb_build_object(
                  'user_id', m.user_id, 'name', m.pirate_name, 'cosmetics', m.cosmetics,
                  'voyage', m.voyage, 'ship', m.ship, 'updated_at', m.updated_at) order by m.joined_at), '[]'::jsonb)
                  from public.kl_world_members m where m.world_id = p_world),
    'battles', (select coalesce(jsonb_agg(to_jsonb(b)), '[]'::jsonb)
                  from public.kl_active_battles b
                 where b.world_id = p_world
                   and (b.status = 'active' or b.resolved_at > now() - interval '7 days')),
    'events', (select coalesce(jsonb_agg(to_jsonb(e) order by e.id), '[]'::jsonb)
                 from (select * from public.kl_world_events
                        where world_id = p_world and id > greatest(p_since, 0)
                        order by id limit 200) e),
    'server_now', (extract(epoch from now()) * 1000)::bigint
  );
$$;

-- ============================================================ RPC: hoard

create or replace function public.kl_hoard_add(p_world uuid, p_n bigint, p_key text, p_who text default '')
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  w public.kl_worlds;
  ins integer;
begin
  if uid is null or not public.kl_is_member(p_world) then raise exception 'NOT_A_MEMBER' using errcode = '42501'; end if;
  if p_n < 1 or p_n > 100000 then raise exception 'BAD_AMOUNT'; end if;
  select * into w from public.kl_worlds where id = p_world for update;
  insert into public.kl_world_events (world_id, user_id, kind, n, name, dedupe_key)
  values (p_world, uid, 'hoard', p_n, left(p_who, 24), 'hoard:' || coalesce(p_key, gen_random_uuid()::text))
  on conflict do nothing;
  get diagnostics ins = row_count;
  if ins = 1 then
    update public.kl_worlds set hoard = hoard + p_n, updated_at = now() where id = p_world returning * into w;
  end if;
  return jsonb_build_object('ok', true, 'duplicate', ins = 0, 'world', public.kl_world_json(w));
end;
$$;

-- The server owns the price list, so nobody can buy a tier for free.
create or replace function public.kl_hoard_spend(p_world uuid, p_action text, p_arg text, p_key text, p_who text default '')
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  w public.kl_worlds;
  cost bigint;
  ins integer;
begin
  if uid is null or not public.kl_is_member(p_world) then raise exception 'NOT_A_MEMBER' using errcode = '42501'; end if;
  select * into w from public.kl_worlds where id = p_world for update;

  if p_action = 'tier' then
    if w.hoard_tier >= 3 then return jsonb_build_object('ok', false, 'msg', 'THE TAVERN IS FULLY RESTORED', 'world', public.kl_world_json(w)); end if;
    if p_arg::integer <> w.hoard_tier + 1 then return jsonb_build_object('ok', false, 'msg', 'TIER ALREADY CHANGED', 'world', public.kl_world_json(w)); end if;
    cost := case w.hoard_tier when 1 then 6000 else 35000 end;
  elsif p_action in ('kit', 'restore') then
    cost := case p_arg
      when 'lanterns' then 5200 when 'stage' then 1600 when 'range' then 2800 when 'kitchen' then 3600
      when 'r2' then 8000 when 'r3' then 18000 when 'r4' then 35000
      when 's_ship' then 3500 when 's_tailor' then 3500 when 's_galley' then 3000 when 's_envoy' then 6000
      when 'd_pets' then 2500 when 'd_gold' then 2000 when 'd_bones' then 3000 when 'd_jaw' then 2500 when 'd_kraken' then 2500
      else null end;
    if cost is null then raise exception 'BAD_KIT'; end if;
    if p_action = 'kit' and w.hoard_tier < 2 then return jsonb_build_object('ok', false, 'msg', 'UNLOCK TIER 2 FIRST', 'world', public.kl_world_json(w)); end if;
    if coalesce((w.kit ->> p_arg)::boolean, false) then return jsonb_build_object('ok', false, 'msg', 'ALREADY BUILT', 'world', public.kl_world_json(w)); end if;
    /* restoration order: stage 3 needs 2, stage 4 needs 3, stalls and displays need stage 2 */
    if p_arg = 'r3' and not coalesce((w.kit ->> 'r2')::boolean, false) then return jsonb_build_object('ok', false, 'msg', 'RESTORE STAGE 2 FIRST', 'world', public.kl_world_json(w)); end if;
    if p_arg = 'r4' and not coalesce((w.kit ->> 'r3')::boolean, false) then return jsonb_build_object('ok', false, 'msg', 'RESTORE STAGE 3 FIRST', 'world', public.kl_world_json(w)); end if;
    if (p_arg like 's\_%' or p_arg like 'd\_%') and not coalesce((w.kit ->> 'r2')::boolean, false) then return jsonb_build_object('ok', false, 'msg', 'RESTORE STAGE 2 FIRST', 'world', public.kl_world_json(w)); end if;
  else
    raise exception 'BAD_ACTION';
  end if;

  if exists (select 1 from public.kl_world_events where world_id = p_world and dedupe_key = 'spend:' || p_key) then
    return jsonb_build_object('ok', true, 'duplicate', true, 'world', public.kl_world_json(w));
  end if;
  if w.hoard < cost then
    return jsonb_build_object('ok', false, 'msg', 'THE HOARD NEEDS ' || (cost - w.hoard) || 'g MORE', 'world', public.kl_world_json(w));
  end if;

  insert into public.kl_world_events (world_id, user_id, kind, n, name, voyage_id, dedupe_key, payload)
  values (p_world, uid, 'hoard', -cost, left(p_who, 24), null, 'spend:' || p_key,
          jsonb_build_object('action', p_action, 'arg', p_arg))
  on conflict do nothing;
  get diagnostics ins = row_count;
  if ins = 1 then
    update public.kl_worlds
       set hoard = hoard - cost, updated_at = now(),
           hoard_tier = case when p_action = 'tier' then p_arg::integer else hoard_tier end,
           kit = case when p_action in ('kit', 'restore') then kit || jsonb_build_object(p_arg, true) else kit end
     where id = p_world returning * into w;
  end if;
  return jsonb_build_object('ok', true, 'duplicate', ins = 0, 'world', public.kl_world_json(w));
end;
$$;

-- ============================================================ RPC: SOS battles

create or replace function public.kl_begin_battle(
  p_world uuid, p_voyage text, p_owner uuid, p_type text, p_boss_hp integer, p_sloop_hp integer
) returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare b public.kl_active_battles;
begin
  if auth.uid() is null or not public.kl_is_member(p_world) then raise exception 'NOT_A_MEMBER' using errcode = '42501'; end if;
  if not exists (select 1 from public.kl_world_members where world_id = p_world and user_id = p_owner) then
    raise exception 'OWNER_NOT_IN_WORLD';
  end if;
  if p_type is null or p_type not in ('skelly_sloop', 'megalodon', 'kraken', 'cap_gilded', 'cap_shadow', 'cap_ashen') then
    raise exception 'INVALID_ENCOUNTER_TYPE';
  end if;
  insert into public.kl_active_battles (world_id, voyage_id, owner_id, encounter_type, boss_hp, max_boss_hp, sloop_hp, max_sloop_hp)
  values (p_world, left(p_voyage, 64), p_owner, p_type, least(greatest(p_boss_hp, 1), 1000), least(greatest(p_boss_hp, 1), 1000),
          least(greatest(p_sloop_hp, 1), 1000), least(greatest(p_sloop_hp, 1), 1000))
  on conflict (world_id, voyage_id) do nothing;
  select * into b from public.kl_active_battles where world_id = p_world and voyage_id = left(p_voyage, 64);
  return to_jsonb(b);
end;
$$;

-- Atomic HP delta: two phones firing at once both land, neither overwrites the other.
create or replace function public.kl_battle_delta(p_battle uuid, p_boss_delta integer, p_sloop_delta integer)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare b public.kl_active_battles;
begin
  select * into b from public.kl_active_battles where id = p_battle;
  if not found or auth.uid() is null or not public.kl_is_member(b.world_id) then
    raise exception 'NOT_A_MEMBER' using errcode = '42501';
  end if;
  update public.kl_active_battles
     set boss_hp = least(max_boss_hp, greatest(0, boss_hp + p_boss_delta)),
         sloop_hp = least(max_sloop_hp, greatest(0, sloop_hp + p_sloop_delta)),
         updated_at = now()
   where id = p_battle and status = 'active'
  returning * into b;
  if not found then select * into b from public.kl_active_battles where id = p_battle; end if;
  return to_jsonb(b);
end;
$$;

create or replace function public.kl_battle_station(p_battle uuid, p_station text, p_name text, p_cosmetics jsonb)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  b public.kl_active_battles;
  uid uuid := auth.uid();
  nowms bigint := (extract(epoch from now()) * 1000)::bigint;
begin
  select * into b from public.kl_active_battles where id = p_battle;
  if not found or uid is null or not public.kl_is_member(b.world_id) then
    raise exception 'NOT_A_MEMBER' using errcode = '42501';
  end if;
  update public.kl_active_battles
     set active_defenders =
           coalesce((select jsonb_agg(e) from jsonb_array_elements(active_defenders) e
                      where e ->> 'pid' <> uid::text and nowms - coalesce((e ->> 'last')::bigint, 0) < 60000), '[]'::jsonb)
           || jsonb_build_array(jsonb_build_object('pid', uid, 'name', left(coalesce(p_name, 'PIRATE'), 24),
                'cosmetics', coalesce(p_cosmetics, '{}'), 'station', coalesce(p_station, 'port'), 'last', nowms)),
         updated_at = now()
   where id = p_battle and status = 'active'
  returning * into b;
  if not found then select * into b from public.kl_active_battles where id = p_battle; end if;
  return to_jsonb(b);
end;
$$;

-- Exactly-once resolution. The row lock + status flag mean the first caller resolves;
-- every other caller (and every retry) gets {"already": true}. The Crew Hoard is credited
-- inside this one transaction, with a deterministic dedupe key resolve:<battle id>.
create or replace function public.kl_resolve_battle(
  p_battle uuid, p_win boolean, p_boss_delta integer default 0, p_sloop_delta integer default 0
) returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  b public.kl_active_battles;
  uid uuid := auth.uid();
  hero integer;
  credit bigint;
begin
  select * into b from public.kl_active_battles where id = p_battle for update;
  if not found or uid is null or not public.kl_is_member(b.world_id) then
    raise exception 'NOT_A_MEMBER' using errcode = '42501';
  end if;
  if b.status = 'resolved' then
    return to_jsonb(b) || jsonb_build_object('already', true);
  end if;

  hero := 120 + (case when b.encounter_type = 'kraken' then 3 else 2 end) * 60;
  credit := case when p_win then round(hero * 0.5) else 0 end;

  update public.kl_active_battles
     set status = 'resolved', result = case when p_win then 'win' else 'loss' end,
         boss_hp = case when p_win then 0 else least(max_boss_hp, greatest(0, boss_hp + p_boss_delta)) end,
         sloop_hp = case when p_win then least(max_sloop_hp, greatest(1, sloop_hp + p_sloop_delta))
                         else 0 end,
         resolved_by = uid, resolved_at = now(), updated_at = now()
   where id = p_battle
  returning * into b;

  if p_win then
    update public.kl_worlds set hoard = hoard + credit, updated_at = now() where id = b.world_id;
  end if;
  insert into public.kl_world_events (world_id, user_id, kind, n, voyage_id, dedupe_key, payload)
  values (b.world_id, uid, case when p_win then 'victory' else 'defeat' end, credit, b.voyage_id,
          'resolve:' || b.id,
          jsonb_build_object('battle_id', b.id, 'hero', hero, 'hoard_credit', credit,
                             'encounter', b.encounter_type, 'defenders', b.active_defenders))
  on conflict do nothing;

  return to_jsonb(b) || jsonb_build_object('already', false, 'hero', hero, 'hoard_credit', credit);
end;
$$;

-- ============================================================ function privileges

do $$
declare f text;
begin
  foreach f in array array[
    'kl_is_member(uuid)', 'kl_save_profile(text, jsonb, jsonb, integer, boolean)',
    'kl_create_world(text, text, jsonb, bigint, integer, jsonb)', 'kl_join_world(text, text, jsonb)',
    'kl_leave_world(uuid)', 'kl_my_worlds()', 'kl_world_state(uuid, bigint)',
    'kl_hoard_add(uuid, bigint, text, text)', 'kl_hoard_spend(uuid, text, text, text, text)',
    'kl_begin_battle(uuid, text, uuid, text, integer, integer)', 'kl_battle_delta(uuid, integer, integer)',
    'kl_battle_station(uuid, text, text, jsonb)', 'kl_resolve_battle(uuid, boolean, integer, integer)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- internal helpers: not callable from the API
revoke execute on function public.kl_gen_code() from public, anon, authenticated;
revoke execute on function public.kl_world_json(public.kl_worlds) from public, anon;
grant execute on function public.kl_world_json(public.kl_worlds) to authenticated;

-- ============================================================ RPC: founder-only crew reset
create or replace function public.kl_reset_world(p_world uuid)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  w public.kl_worlds;
begin
  if uid is null then raise exception 'NOT_A_MEMBER' using errcode = '42501'; end if;
  select * into w from public.kl_worlds where id = p_world for update;
  if w.id is null then raise exception 'NO_WORLD'; end if;
  if w.founder_id <> uid then raise exception 'FOUNDER_ONLY' using errcode = '42501'; end if;
  update public.kl_worlds set hoard = 0, hoard_tier = 1, kit = '{}'::jsonb,
         reset_epoch = coalesce(reset_epoch, 0) + 1, updated_at = now()
   where id = p_world returning * into w;
  delete from public.kl_active_battles where world_id = p_world;
  delete from public.kl_world_events where world_id = p_world;
  update public.kl_world_members set voyage = null, ship = null, updated_at = now() where world_id = p_world;
  return jsonb_build_object('ok', true, 'world', public.kl_world_json(w));
end;
$$;
revoke all on function public.kl_reset_world(uuid) from public, anon;
grant execute on function public.kl_reset_world(uuid) to authenticated;
