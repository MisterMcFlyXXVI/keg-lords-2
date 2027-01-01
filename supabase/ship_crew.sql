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
revoke all on function public.kl_clear_guests() from public, anon, authenticated;
grant execute on function public.kl_board_ship(uuid, uuid) to authenticated;
grant execute on function public.kl_leave_ship(uuid) to authenticated;
