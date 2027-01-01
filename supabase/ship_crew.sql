-- Keg Lords: join a crewmate's ship (run once after schema.sql; safe to re-run).
-- A guest's member row points at the captain they sail with. Berths follow the captain's hull.

alter table public.kl_world_members add column if not exists aboard uuid;
-- no UPDATE grant on "aboard": only the functions below may change it

create or replace function public.kl_board_ship(p_world uuid, p_captain uuid)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  me public.kl_world_members;
  cap public.kl_world_members;
  berths integer;
  taken integer;
begin
  if uid is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  if p_captain = uid then raise exception 'OWN_SHIP'; end if;
  -- the world row lock serialises boarding, so the last berth cannot be taken twice
  perform 1 from public.kl_worlds where id = p_world for update;
  select * into me from public.kl_world_members where world_id = p_world and user_id = uid;
  if not found then raise exception 'NOT_A_MEMBER'; end if;
  select * into cap from public.kl_world_members where world_id = p_world and user_id = p_captain;
  if not found then raise exception 'CAPTAIN_NOT_FOUND'; end if;
  if cap.aboard is not null then raise exception 'CAPTAIN_IS_A_GUEST'; end if;
  berths := case cap.cosmetics -> 'ship' ->> 'klass' when 'galleon' then 3 when 'brigantine' then 2 else 1 end;
  select count(*) into taken from public.kl_world_members
   where world_id = p_world and aboard = p_captain and user_id <> uid;
  if taken >= berths then raise exception 'SHIP_FULL'; end if;

  update public.kl_world_members set aboard = null where world_id = p_world and aboard = uid;
  update public.kl_world_members set aboard = p_captain, voyage = null, ship = null, updated_at = now()
   where world_id = p_world and user_id = uid;
  insert into public.kl_world_events (world_id, user_id, kind, name, payload)
  values (p_world, uid, 'log', me.pirate_name,
          jsonb_build_object('text', upper(me.pirate_name) || ' CAME ABOARD ' || upper(cap.pirate_name) || '''S SHIP.'));
  return jsonb_build_object('ok', true, 'berths', berths, 'taken', taken + 1);
end;
$$;

create or replace function public.kl_leave_ship(p_world uuid)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  update public.kl_world_members set aboard = null, updated_at = now()
   where world_id = p_world and user_id = uid;
  return jsonb_build_object('ok', true);
end;
$$;

-- a captain who leaves the crew puts their guests ashore
create or replace function public.kl_clear_guests()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  update public.kl_world_members set aboard = null where world_id = old.world_id and aboard = old.user_id;
  return old;
end;
$$;
drop trigger if exists kl_members_clear_guests on public.kl_world_members;
create trigger kl_members_clear_guests after delete on public.kl_world_members
  for each row execute function public.kl_clear_guests();

-- ------------------------------------------------ idle voyages: the captain is away
-- A captain's phone reports in every few seconds while the game is open. After 45 s of silence
-- anyone aboard may bank the haul of an arrived voyage and chart the next one.

create or replace function public.kl_finish_voyage(p_world uuid, p_captain uuid, p_voyage text, p_value bigint)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  cap public.kl_world_members;
  guests uuid[];
  total bigint;
  personal bigint;
begin
  if uid is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  perform 1 from public.kl_worlds where id = p_world for update;
  if not exists (select 1 from public.kl_world_members where world_id = p_world and user_id = uid and aboard = p_captain) then
    raise exception 'NOT_ABOARD';
  end if;
  select * into cap from public.kl_world_members where world_id = p_world and user_id = p_captain;
  if cap.updated_at > now() - interval '45 seconds' then raise exception 'CAPTAIN_ABOARD'; end if;
  -- already banked, or the captain moved on: nothing to pay
  if cap.voyage is null or cap.voyage ->> 'id' is distinct from p_voyage or cap.voyage ->> 'status' = 'done' then
    return jsonb_build_object('ok', false);
  end if;
  if coalesce((cap.voyage ->> 'arrivalAt')::numeric, 0) > extract(epoch from now()) * 1000 + 60000 then
    raise exception 'STILL_AT_SEA';
  end if;
  select array_agg(user_id order by joined_at) into guests
    from public.kl_world_members where world_id = p_world and aboard = p_captain;
  total := least(greatest(coalesce(p_value, 0), 0), 6000);
  personal := round(total * 0.6);
  -- everyone aboard is paid what a lone captain would be; the hoard takes its share once
  update public.kl_world_members set voyage = cap.voyage || '{"status":"done","cargo":[]}'::jsonb
   where world_id = p_world and user_id = p_captain;
  update public.kl_worlds set hoard = hoard + (total - personal), updated_at = now() where id = p_world;
  insert into public.kl_world_events (world_id, user_id, kind, name, voyage_id, dedupe_key, payload)
  values (p_world, uid, 'haul', cap.pirate_name, p_voyage, 'haul:' || p_voyage,
          jsonb_build_object('captain', p_captain, 'voyage', p_voyage, 'to', to_jsonb(guests), 'each', personal,
            'captain_each', personal, 'where', cap.voyage ->> 'toName'))
  on conflict do nothing;
  return jsonb_build_object('ok', true, 'each', personal);
end;
$$;

create or replace function public.kl_guest_course(p_world uuid, p_captain uuid, p_voyage jsonb)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  cap public.kl_world_members;
begin
  if uid is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  perform 1 from public.kl_worlds where id = p_world for update;
  if not exists (select 1 from public.kl_world_members where world_id = p_world and user_id = uid and aboard = p_captain) then
    raise exception 'NOT_ABOARD';
  end if;
  select * into cap from public.kl_world_members where world_id = p_world and user_id = p_captain;
  if cap.updated_at > now() - interval '45 seconds' then raise exception 'CAPTAIN_ABOARD'; end if;
  if cap.voyage is not null and cap.voyage ->> 'status' <> 'done' then raise exception 'UNDERWAY'; end if;
  if p_voyage ->> 'status' is distinct from 'sailing' or pg_column_size(p_voyage) > 60000 then raise exception 'BAD_COURSE'; end if;
  update public.kl_world_members set voyage = p_voyage where world_id = p_world and user_id = p_captain;
  insert into public.kl_world_events (world_id, user_id, kind, name, voyage_id, payload)
  values (p_world, uid, 'course', cap.pirate_name, p_voyage ->> 'id',
          jsonb_build_object('captain', p_captain, 'voyage', p_voyage));
  return jsonb_build_object('ok', true);
end;
$$;

-- "last heard from" must come from the server's clock, not a phone's
create or replace function public.kl_stamp_member()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user = 'authenticated' then new.updated_at := now(); end if;
  return new;
end;
$$;
drop trigger if exists kl_members_stamp on public.kl_world_members;
create trigger kl_members_stamp before update on public.kl_world_members
  for each row execute function public.kl_stamp_member();

create or replace function public.kl_world_state(p_world uuid, p_since bigint default 0)
returns jsonb
language sql stable
set search_path = public
as $$
  select jsonb_build_object(
    'world', (select public.kl_world_json(w) from public.kl_worlds w where w.id = p_world),
    'members', (select coalesce(jsonb_agg(jsonb_build_object(
                  'user_id', m.user_id, 'name', m.pirate_name, 'cosmetics', m.cosmetics, 'aboard', m.aboard,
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

revoke all on function public.kl_board_ship(uuid, uuid) from public, anon;
revoke all on function public.kl_leave_ship(uuid) from public, anon;
revoke all on function public.kl_finish_voyage(uuid, uuid, text, bigint) from public, anon;
revoke all on function public.kl_guest_course(uuid, uuid, jsonb) from public, anon;
grant execute on function public.kl_finish_voyage(uuid, uuid, text, bigint) to authenticated;
grant execute on function public.kl_guest_course(uuid, uuid, jsonb) to authenticated;
revoke all on function public.kl_clear_guests() from public, anon, authenticated;
grant execute on function public.kl_board_ship(uuid, uuid) to authenticated;
grant execute on function public.kl_leave_ship(uuid) to authenticated;
