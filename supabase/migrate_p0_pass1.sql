-- Keg Lords — Audit Fix Pass 1 migration (safe to re-run on an existing database).
--
-- 1. P0-3: widen kl_active_battles.encounter_type for the Order of Souls captains
--          (cap_gilded, cap_shadow, cap_ashen) and validate p_type in kl_begin_battle.
-- 2. P0-4: add kl_worlds.reset_epoch (creator reset tombstone), expose it in
--          kl_world_json, and make kl_reset_world bump it while clearing active
--          battles, events and member voyages.

alter table public.kl_worlds add column if not exists reset_epoch bigint not null default 0;

alter table public.kl_active_battles drop constraint if exists kl_active_battles_encounter_type_check;
alter table public.kl_active_battles add constraint kl_active_battles_encounter_type_check
  check (encounter_type in ('skelly_sloop', 'megalodon', 'kraken', 'cap_gilded', 'cap_shadow', 'cap_ashen'));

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
grant execute on function public.kl_world_json(public.kl_worlds) to authenticated;
