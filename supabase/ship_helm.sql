-- Keg Lords: the shared helm and the captain's course lock (run once after ship_fights.sql; safe to re-run).

alter table public.kl_world_members add column if not exists course_lock boolean not null default false;
grant update (course_lock) on public.kl_world_members to authenticated;

-- A crewmate aboard may chart a course whenever the captain has not locked it.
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
  if cap.course_lock then raise exception 'COURSE_LOCKED'; end if;
  if cap.voyage is not null and cap.voyage ->> 'status' <> 'done' then raise exception 'UNDERWAY'; end if;
  if p_voyage ->> 'status' is distinct from 'sailing' or pg_column_size(p_voyage) > 60000 then raise exception 'BAD_COURSE'; end if;
  update public.kl_world_members set voyage = p_voyage where world_id = p_world and user_id = p_captain;
  insert into public.kl_world_events (world_id, user_id, kind, name, voyage_id, payload)
  values (p_world, uid, 'course', cap.pirate_name, p_voyage ->> 'id',
          jsonb_build_object('captain', p_captain, 'voyage', p_voyage));
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.kl_guest_cancel(p_world uuid, p_captain uuid, p_voyage text)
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
  if cap.course_lock then raise exception 'COURSE_LOCKED'; end if;
  if cap.voyage is null or cap.voyage ->> 'id' is distinct from p_voyage or cap.voyage ->> 'status' <> 'sailing' then
    return jsonb_build_object('ok', false);
  end if;
  update public.kl_world_members set voyage = null where world_id = p_world and user_id = p_captain;
  insert into public.kl_world_events (world_id, user_id, kind, name, voyage_id, payload)
  values (p_world, uid, 'cancel', cap.pirate_name, p_voyage, jsonb_build_object('captain', p_captain, 'voyage', p_voyage));
  return jsonb_build_object('ok', true);
end;
$$;

-- where a crewmate left the ship after steering her while the captain was away
create or replace function public.kl_helm_park(p_world uuid, p_captain uuid, p_x integer, p_y integer, p_angle numeric)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  cap public.kl_world_members;
  spot jsonb;
begin
  if uid is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  if not exists (select 1 from public.kl_world_members where world_id = p_world and user_id = uid and aboard = p_captain) then
    raise exception 'NOT_ABOARD';
  end if;
  select * into cap from public.kl_world_members where world_id = p_world and user_id = p_captain for update;
  if cap.course_lock or cap.updated_at > now() - interval '45 seconds' then return jsonb_build_object('ok', false); end if;
  spot := jsonb_build_object('x', p_x, 'y', p_y, 'angle', p_angle, 'parked', (extract(epoch from now()) * 1000)::bigint);
  update public.kl_world_members set ship = coalesce(cap.ship, '{}'::jsonb) || spot where world_id = p_world and user_id = p_captain;
  delete from public.kl_world_events where world_id = p_world and kind = 'parked' and payload ->> 'captain' = p_captain::text;
  insert into public.kl_world_events (world_id, user_id, kind, name, payload)
  values (p_world, uid, 'parked', cap.pirate_name, spot || jsonb_build_object('captain', p_captain));
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.kl_world_state(p_world uuid, p_since bigint default 0)
returns jsonb
language sql stable
set search_path = public
as $$
  select jsonb_build_object(
    'world', (select public.kl_world_json(w) from public.kl_worlds w where w.id = p_world),
    'members', (select coalesce(jsonb_agg(jsonb_build_object(
                  'user_id', m.user_id, 'name', m.pirate_name, 'cosmetics', m.cosmetics, 'aboard', m.aboard, 'locked', m.course_lock,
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

revoke all on function public.kl_guest_cancel(uuid, uuid, text) from public, anon;
revoke all on function public.kl_helm_park(uuid, uuid, integer, integer, numeric) from public, anon;
grant execute on function public.kl_guest_cancel(uuid, uuid, text) to authenticated;
grant execute on function public.kl_helm_park(uuid, uuid, integer, integer, numeric) to authenticated;
