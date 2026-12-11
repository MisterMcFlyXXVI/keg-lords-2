-- K-11 restoration spends through the shared crew world.
-- Paste this into the Supabase SQL editor (it replaces only kl_hoard_spend).
-- After this runs, the server owns the restoration price list too: the hoard is deducted on
-- the server and the building keys are stored in kl_worlds.kit, so they survive a reload and
-- show up for every member of the crew world.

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
    cost := case w.hoard_tier when 1 then 10000 else 35000 end;
  elsif p_action in ('kit', 'restore') then
    cost := case p_arg
      when 'lanterns' then 7500 when 'stage' then 2500 when 'range' then 4000 when 'kitchen' then 5000
      when 'r2' then 5000 when 'r3' then 10000 when 'r4' then 20000
      when 's_ship' then 3500 when 's_tailor' then 3500 when 's_galley' then 3000 when 's_envoy' then 6000
      when 'd_pets' then 2500 when 'd_gold' then 2000 when 'd_bones' then 3000 when 'd_jaw' then 2500 when 'd_kraken' then 2500
      else null end;
    if cost is null then raise exception 'BAD_KIT'; end if;
    if p_action = 'kit' and w.hoard_tier < 2 then return jsonb_build_object('ok', false, 'msg', 'UNLOCK TIER 2 FIRST', 'world', public.kl_world_json(w)); end if;
    if coalesce((w.kit ->> p_arg)::boolean, false) then return jsonb_build_object('ok', false, 'msg', 'ALREADY BUILT', 'world', public.kl_world_json(w)); end if;
    -- restoration order: stage 3 needs 2, stage 4 needs 3, stalls and displays need stage 2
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
