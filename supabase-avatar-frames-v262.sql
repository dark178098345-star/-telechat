-- REVIEW BEFORE APPLYING. Requires the existing ExstraChat wallet v197.
-- No existing tables, policies, profiles, gifts or balances are migrated.
begin;
set local lock_timeout='5s';
set local statement_timeout='60s';

create schema if not exists exstra_avatar_frames_v262;
revoke all on schema exstra_avatar_frames_v262 from public,anon,authenticated;
create table if not exists exstra_avatar_frames_v262.catalog (
 id text primary key check(id ~ '^[a-z][a-z0-9-]{2,47}$'),
 price bigint not null check(price between 1 and 1000000000)
);
insert into exstra_avatar_frames_v262.catalog(id,price) values
 ('midnight-roses',2800),('smoky-crown',7500),('fallen-wings',18000)
on conflict(id) do nothing;

create table if not exists exstra_avatar_frames_v262.owned (
 nick text not null references public.users(nick) on update cascade on delete cascade,
 frame_id text not null references exstra_avatar_frames_v262.catalog(id),
 charged bigint not null check(charged>=0), bought_at timestamptz not null default now(),
 primary key(nick,frame_id)
);
create table if not exists exstra_avatar_frames_v262.equipped (
 nick text primary key, frame_id text not null,
 foreign key(nick,frame_id) references exstra_avatar_frames_v262.owned(nick,frame_id) on update cascade on delete cascade
);
alter table exstra_avatar_frames_v262.catalog enable row level security;
alter table exstra_avatar_frames_v262.owned enable row level security;
alter table exstra_avatar_frames_v262.equipped enable row level security;
revoke all on all tables in schema exstra_avatar_frames_v262 from public,anon,authenticated;

-- Only the visible cosmetic is public, never inventory or a purchase receipt.
create or replace view public.exstra_avatar_frames_public_v262 with(security_barrier=true) as
 select nick,frame_id from exstra_avatar_frames_v262.equipped;
revoke all on public.exstra_avatar_frames_public_v262 from public,anon,authenticated;
grant select on public.exstra_avatar_frames_public_v262 to anon,authenticated;

-- The site currently uses the same legacy account check as wallet v197.
-- All inputs select predefined products and actions; clients cannot provide a debit amount.
create or replace function public.exstra_avatar_frames_rpc_v262(
 p_nick text,p_pass text,p_action text,p_data jsonb default '{}',p_request uuid default null
) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor text; item text; quote bigint; cost bigint; balance_now bigint;
begin
 select u.nick into actor from public.users u where u.nick=lower(trim(p_nick)) and u.pass=p_pass;
 if actor is null then raise exception 'Войди в аккаунт заново'; end if;
 if p_action is null or p_action not in ('state','buy','equip','unequip') or p_data is null or jsonb_typeof(p_data)<>'object' or octet_length(p_data::text)>1024 then
  raise exception 'Некорректное действие';
 end if;

 if p_action<>'state' then
  insert into public.exstra_wallets_v197(nick) values(actor) on conflict(nick) do nothing;
  -- Same wallet lock used by gifts, transfers and Premium; one caller can spend at a time.
  perform 1 from public.exstra_wallets_v197 w where w.nick=actor for update;
  item:=p_data->>'frame_id';
  if p_action='buy' then
   select c.price into cost from exstra_avatar_frames_v262.catalog c where c.id=item;
   if cost is null then raise exception 'Рамка не найдена'; end if;
   if not exists(select 1 from exstra_avatar_frames_v262.owned o where o.nick=actor and o.frame_id=item) then
    if coalesce(p_data->>'expected_price','') !~ '^[1-9][0-9]{0,9}$' then raise exception 'Подтверди цену'; end if;
    quote:=(p_data->>'expected_price')::bigint;
    if quote<>cost then raise exception 'Цена изменилась. Открой каталог заново'; end if;
    if actor<>'creator' then
     update public.exstra_wallets_v197 w set balance=w.balance-cost where w.nick=actor and w.balance>=cost;
     if not found then raise exception 'Недостаточно Лун'; end if;
    end if;
    insert into exstra_avatar_frames_v262.owned(nick,frame_id,charged) values(actor,item,case when actor='creator' then 0 else cost end);
   end if;
  elsif p_action='equip' then
   if not exists(select 1 from exstra_avatar_frames_v262.owned o where o.nick=actor and o.frame_id=item) then raise exception 'У тебя нет этой рамки'; end if;
   insert into exstra_avatar_frames_v262.equipped(nick,frame_id) values(actor,item)
   on conflict(nick) do update set frame_id=excluded.frame_id;
  else
   delete from exstra_avatar_frames_v262.equipped e where e.nick=actor;
  end if;
 end if;
 select w.balance into balance_now from public.exstra_wallets_v197 w where w.nick=actor;
 return jsonb_build_object('ok',true,'unlimited',actor='creator','balance',case when actor='creator' then null else coalesce(balance_now,50) end,
  'owned',coalesce((select jsonb_agg(o.frame_id order by o.frame_id) from exstra_avatar_frames_v262.owned o where o.nick=actor),'[]'::jsonb),
  'equipped',(select e.frame_id from exstra_avatar_frames_v262.equipped e where e.nick=actor),
  'prices',(select jsonb_object_agg(c.id,c.price) from exstra_avatar_frames_v262.catalog c));
end;
$$;
revoke all on function public.exstra_avatar_frames_rpc_v262(text,text,text,jsonb,uuid) from public;
grant execute on function public.exstra_avatar_frames_rpc_v262(text,text,text,jsonb,uuid) to anon,authenticated;
commit;
