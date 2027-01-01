-- Keg Lords: fights on shared ships (run once after ship_crew.sql; safe to re-run).

alter table public.kl_active_battles add column if not exists base_boss_hp integer;
alter table public.kl_active_battles add column if not exists fighters uuid[] not null default '{}';

-- Manning a station. Each new fighter after the first adds half the boss's starting health.
create or replace function public.kl_battle_station(p_battle uuid, p_station text, p_name text, p_cosmetics jsonb)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  b public.kl_active_battles;
  uid uuid := auth.uid();
  nowms bigint := (extract(epoch from now()) * 1000)::bigint;
  extra integer := 0;
begin
  select * into b from public.kl_active_battles where id = p_battle for update;
  if not found or uid is null or not public.kl_is_member(b.world_id) then
    raise exception 'NOT_A_MEMBER' using errcode = '42501';
  end if;
  if b.status = 'active' and not (uid = any (b.fighters)) and cardinality(b.fighters) between 1 and 3 then
    extra := coalesce(b.base_boss_hp, b.max_boss_hp) / 2;
  end if;
  update public.kl_active_battles
     set base_boss_hp = coalesce(base_boss_hp, max_boss_hp),
         fighters = case when uid = any (fighters) then fighters else fighters || uid end,
         max_boss_hp = max_boss_hp + extra,
         boss_hp = boss_hp + extra,
         active_defenders =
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

-- Nobody answered: the ship slips away. No reward, no loss.
create or replace function public.kl_slip_battle(p_world uuid, p_voyage text)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare uid uuid := auth.uid();
begin
  if uid is null or not public.kl_is_member(p_world) then raise exception 'NOT_A_MEMBER' using errcode = '42501'; end if;
  delete from public.kl_active_battles
   where world_id = p_world and voyage_id = left(p_voyage, 64) and status = 'active'
     and (owner_id = uid or (created_at < now() - interval '10 minutes' and updated_at < now() - interval '60 seconds'));
  return jsonb_build_object('ok', true);
end;
$$;

-- A fight the crew finished while the captain was away is written into the captain's voyage,
-- so the guests aboard see the ship carry on.
create or replace function public.kl_apply_away_result()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  cap public.kl_world_members;
  v jsonb;
  cargo jsonb;
  arrive numeric;
  met numeric;
begin
  select * into cap from public.kl_world_members where world_id = new.world_id and user_id = new.owner_id for update;
  if not found or cap.updated_at > now() - interval '45 seconds' then return new; end if;
  v := cap.voyage;
  if v is null or v ->> 'id' is distinct from new.voyage_id or v ->> 'status' = 'done' then return new; end if;
  cargo := coalesce(v -> 'cargo', '[]'::jsonb);
  arrive := coalesce((v ->> 'arrivalAt')::numeric, 0);
  met := coalesce((v -> 'encounter' ->> 'at')::numeric, arrive);
  if new.result = 'win' then
    cargo := cargo || jsonb_build_array(jsonb_build_object('tier', case when new.encounter_type = 'kraken' then 3 else 2 end, 'ashen', false, 'kind', 'CAPTAIN'));
  else
    if jsonb_array_length(cargo) > 0 then cargo := cargo - (jsonb_array_length(cargo) - 1); end if;
    arrive := arrive + greatest(0, arrive - met);
  end if;
  update public.kl_world_members
     set voyage = v || jsonb_build_object('status', 'sailing', 'cargo', cargo, 'arrivalAt', arrive,
                     'encounter', coalesce(v -> 'encounter', '{}'::jsonb) || '{"cleared":true}'::jsonb)
   where world_id = new.world_id and user_id = new.owner_id;
  return new;
end;
$$;
drop trigger if exists kl_battles_away_result on public.kl_active_battles;
create trigger kl_battles_away_result after update of status on public.kl_active_battles
  for each row when (old.status = 'active' and new.status = 'resolved')
  execute function public.kl_apply_away_result();

revoke all on function public.kl_battle_station(uuid, text, text, jsonb) from public, anon;
revoke all on function public.kl_slip_battle(uuid, text) from public, anon;
revoke all on function public.kl_apply_away_result() from public, anon, authenticated;
grant execute on function public.kl_battle_station(uuid, text, text, jsonb) to authenticated;
grant execute on function public.kl_slip_battle(uuid, text) to authenticated;
