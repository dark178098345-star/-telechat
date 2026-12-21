-- ExstraChat: статус канала. Выполнять целиком в SQL Editor только после согласования.
begin;
alter table public.rooms add column if not exists channel_verified boolean not null default false;

-- Тот же формат вызова и авторизация, что у exstra_xrc_v268. Балансы не затрагиваются.
create or replace function public.exstra_channel_badge_v272(
  p_nick text, p_pass text, p_action text, p_data jsonb, p_request uuid default null
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  target_id bigint := (p_data->>'room_id')::bigint;
  enabled boolean;
begin
  if p_nick is distinct from 'creator' or coalesce(p_pass,'') = ''
     or not exists (select 1 from public.users where nick='creator' and pass=p_pass)
  then raise exception 'Только @creator может менять статус канала'; end if;
  if p_action is null or p_action not in ('verify','revoke')
  then raise exception 'Неизвестное действие'; end if;
  update public.rooms set channel_verified = (p_action = 'verify')
    where id=target_id and type='channel' and owner_nick=p_data->>'owner'
    returning channel_verified into enabled;
  if not found then raise exception 'Канал или его владелец изменился'; end if;
  return jsonb_build_object('room_id',target_id::text,'verified',enabled);
end;
$$;
revoke all on function public.exstra_channel_badge_v272(text,text,text,jsonb,uuid) from public;
grant execute on function public.exstra_channel_badge_v272(text,text,text,jsonb,uuid) to anon,authenticated;

-- Запрет прямой установки через REST, даже если владелец может редактировать rooms.
create or replace function public.guard_channel_badge_v272()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
  if tg_op='INSERT' then
    new.channel_verified := false;
  elsif new.type <> 'channel' or new.owner_nick is distinct from old.owner_nick
        or new.id is distinct from old.id then
    new.channel_verified := false;
  elsif new.channel_verified is distinct from old.channel_verified and
    current_user <> (select pg_get_userbyid(proowner) from pg_proc where
      oid='public.exstra_channel_badge_v272(text,text,text,jsonb,uuid)'::regprocedure)
  then raise exception 'Изменение галочки напрямую запрещено'; end if;
  return new;
end;
$$;
revoke all on function public.guard_channel_badge_v272() from public,anon,authenticated;
drop trigger if exists guard_channel_badge_v272 on public.rooms;
create trigger guard_channel_badge_v272 before insert or update on public.rooms
for each row execute function public.guard_channel_badge_v272();
notify pgrst, 'reload schema';
commit;
