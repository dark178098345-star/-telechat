-- Only server-confirmed wallet transactions can put gift/transfer cards into a DM.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '30s';
create schema if not exists exstra_gift_events_v257;
revoke all on schema exstra_gift_events_v257 from public, anon, authenticated, service_role;
create table if not exists exstra_gift_events_v257.activity (
 id bigint generated always as identity primary key,
 actor text not null references public.users(nick) on delete cascade,
 target text not null references public.users(nick) on delete cascade,
 kind text not null check (kind in ('gift','transfer')),
 amount bigint not null check (amount > 0), note text not null,
 gift_record bigint unique references public.user_gifts(id) on delete cascade, gift_id text, gift_name text, theme text, rarity text, limited boolean,
 at bigint not null
);
create index if not exists exstra_gift_dm_v257 on exstra_gift_events_v257.activity(actor,target,id desc);
create index if not exists exstra_gift_inbox_v257 on exstra_gift_events_v257.activity(target,at desc);
create table if not exists exstra_gift_events_v257.featured (
 nick text primary key references public.users(nick) on delete cascade,
 gift_record bigint not null references public.user_gifts(id) on delete cascade
);
alter table exstra_gift_events_v257.activity enable row level security;
alter table exstra_gift_events_v257.featured enable row level security;
revoke all on all tables in schema exstra_gift_events_v257 from public, anon, authenticated, service_role;

create or replace function exstra_gift_events_v257.on_received()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into exstra_gift_events_v257.activity(actor,target,kind,amount,note,gift_record,gift_id,gift_name,theme,rarity,limited,at)
 values(new.sender_nick,new.owner_nick,'gift',new.price,left(new.message,120),new.id,new.gift_id,new.gift_name,new.theme,new.rarity,new.limited,new.created_at)
 on conflict(gift_record) do nothing;
 return new;
end $$;
create or replace function exstra_gift_events_v257.on_transfer()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into exstra_gift_events_v257.activity(actor,target,kind,amount,note,at)
 values(new.actor,new.target,'transfer',new.amount,left(new.note,120),(extract(epoch from new.created_at)*1000)::bigint);
 return new;
end $$;
revoke all on function exstra_gift_events_v257.on_received(), exstra_gift_events_v257.on_transfer() from public, anon, authenticated, service_role;
drop trigger if exists exstra_gift_received_v257 on public.user_gifts;
create trigger exstra_gift_received_v257 after insert on public.user_gifts for each row execute function exstra_gift_events_v257.on_received();
drop trigger if exists exstra_gift_transfer_v257 on public.exstra_wallet_ledger_v197;
create trigger exstra_gift_transfer_v257 after insert on public.exstra_wallet_ledger_v197 for each row when(new.kind='transfer') execute function exstra_gift_events_v257.on_transfer();

create or replace function public.exstra_gift_activity_v257(p_nick text,p_pass text,p_action text,p_data jsonb default '{}',p_request uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_actor text; v_peer text; v_after bigint; v_record bigint;
begin
 select nick into v_actor from public.users where nick=lower(trim(p_nick)) and pass=p_pass;
 if v_actor is null then raise exception 'Войди в аккаунт заново'; end if;
 if p_action='pin' or p_action='unpin' then
  if coalesce(p_data->>'record','') !~ '^[1-9][0-9]{0,17}$' then raise exception 'Подарок не найден';end if;
  v_record:=(p_data->>'record')::bigint;
  if p_action='unpin' then
   delete from exstra_gift_events_v257.featured where nick=v_actor and gift_record=v_record;
  else
   if not exists(select 1 from public.user_gifts where id=v_record and owner_nick=v_actor) then raise exception 'Подарок не найден';end if;
   insert into exstra_gift_events_v257.featured(nick,gift_record) values(v_actor,v_record)
    on conflict(nick) do update set gift_record=excluded.gift_record;
  end if;
  return jsonb_build_object('ok',true);
 end if;
 if p_action<>'feed' or p_action is null then raise exception 'Неизвестное действие';end if;
 v_peer:=lower(trim(p_data->>'peer'));
 if v_peer is not null and v_peer !~ '^[a-z0-9_]{1,64}$' then v_peer:=null;end if;
 if coalesce(p_data->>'after','') ~ '^[0-9]{1,15}$' then
  v_after:=greatest((p_data->>'after')::bigint,(extract(epoch from now()-interval '1 day')*1000)::bigint);
 end if;
 return jsonb_build_object(
  'now',(extract(epoch from clock_timestamp())*1000)::bigint,
  'pinned',(select gift_record from exstra_gift_events_v257.featured where nick=v_actor),
  'dm',coalesce((select jsonb_agg(to_jsonb(t) order by t.at,t.id) from (
   select * from exstra_gift_events_v257.activity
   where (actor=v_actor and target=v_peer) or (actor=v_peer and target=v_actor)
   order by id desc limit 40) t),'[]'::jsonb),
  'incoming',coalesce((select jsonb_agg(to_jsonb(t) order by t.at,t.id) from (
   select * from exstra_gift_events_v257.activity where target=v_actor and actor<>v_actor and at>=v_after
   order by at desc,id desc limit 20) t),'[]'::jsonb)
 );
end $$;
revoke all on function public.exstra_gift_activity_v257(text,text,text,jsonb,uuid) from public;
grant execute on function public.exstra_gift_activity_v257(text,text,text,jsonb,uuid) to anon, authenticated;

-- Only the explicitly featured collectible and its public name, never notes or sender.
create or replace function public.exstra_featured_gift_v257(p_nick text)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',g.gift_id,'name',g.gift_name,'theme',g.theme)
 from exstra_gift_events_v257.featured f join public.user_gifts g on g.id=f.gift_record
 where f.nick=lower(trim(p_nick)) and g.owner_nick=f.nick
$$;
revoke all on function public.exstra_featured_gift_v257(text) from public;
grant execute on function public.exstra_featured_gift_v257(text) to anon, authenticated;
commit;
