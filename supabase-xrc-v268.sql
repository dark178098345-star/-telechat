-- ExstraChat XRC. Review before running. No backfill, no minting, no real money.
begin;
set local lock_timeout='5s';
create schema if not exists exstra_xrc_v268;
revoke all on schema exstra_xrc_v268 from public,anon,authenticated;
create table if not exists exstra_xrc_v268.listings (
 record bigint primary key references public.user_gifts(id) on delete cascade,
 seller text not null references public.users(nick) on delete cascade,
 token uuid unique not null default gen_random_uuid(),
 price bigint check(price between 1 and 1000000000),
 wanted text references public.moon_gifts(id),
 listed_at timestamptz not null default now(),
 check ((price is null) <> (wanted is null))
);
create table if not exists exstra_xrc_v268.history (
 id bigint generated always as identity primary key,
 record bigint not null references public.user_gifts(id) on delete cascade,
 previous_owner text not null, next_owner text not null,
 price bigint, swapped_for bigint, at timestamptz not null default now(),
 -- Retain legacy captions privately, never include them in the market or history response.
 original_caption text
);
create index if not exists xrc_history_record on exstra_xrc_v268.history(record,id desc);
create index if not exists xrc_listed_recent on exstra_xrc_v268.listings(listed_at desc);
create table if not exists exstra_xrc_v268.receipts (
 actor text not null, request_id uuid not null, operation jsonb not null,
 primary key(actor,request_id)
);
alter table exstra_xrc_v268.listings enable row level security;
alter table exstra_xrc_v268.history enable row level security;
alter table exstra_xrc_v268.receipts enable row level security;
revoke all on all tables in schema exstra_xrc_v268 from public,anon,authenticated;

-- No sender, private message, billing history or balance in market results.
create or replace view exstra_xrc_v268.items as
 select g.id as seq,g.id::text as serial,g.owner_nick as holder,g.gift_id as design,
  g.gift_name as name,g.rarity,g.limited,g.theme,g.created_at as issued,
  l.token,l.price,l.wanted,w.name as wanted_name,l.listed_at
 from public.user_gifts g
 left join exstra_xrc_v268.listings l on l.record=g.id and l.seller=g.owner_nick
 left join public.moon_gifts w on w.id=l.wanted
 where g.limited or g.rarity in ('rare','epic','legendary','mythic');
revoke all on exstra_xrc_v268.items from public,anon,authenticated;

create or replace function public.exstra_xrc_v268(
 p_nick text,p_pass text,p_action text,p_data jsonb default '{}',p_request uuid default null
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 who text; rid bigint; offered bigint; asking bigint; wanted_id text; seller_nick text;
 lot exstra_xrc_v268.listings; previous jsonb; result jsonb; rec public.user_gifts;
 swap_rec public.user_gifts; after_id bigint;
begin
 select u.nick into who from public.users u where u.nick=lower(trim(p_nick)) and u.pass=p_pass;
 if who is null then raise exception 'Войди в аккаунт заново'; end if;
 if p_action is null or p_action not in ('market','mine','history','list','cancel','buy','swap')
    or p_data is null or jsonb_typeof(p_data)<>'object' or octet_length(p_data::text)>1000 then
  raise exception 'Некорректная операция';
 end if;
 if p_action in ('market','mine') then
  after_id:=coalesce((p_data->>'before')::bigint,9223372036854775807);
  select coalesce(jsonb_agg(to_jsonb(t)-'seq' order by t.seq desc),'[]'::jsonb) into result from (
   select * from exstra_xrc_v268.items i where i.seq<after_id
   and (case when p_action='mine' then i.holder=who else i.token is not null end)
   and (p_data->>'serial' is null or i.seq=(p_data->>'serial')::bigint)
   and (p_data->>'design' is null or i.design=p_data->>'design')
   order by i.seq desc limit 40
  ) t;
  return jsonb_build_object('items',result);
 end if;
 rid:=(p_data->>'serial')::bigint;
 if rid is null or rid<1 then raise exception 'Укажи номер XRC'; end if;
 if p_action='history' then
  if not exists(select from exstra_xrc_v268.items i where i.seq=rid and i.holder=who)
    and not exists(select from exstra_xrc_v268.history h where h.record=rid and who in (h.previous_owner,h.next_owner))
    then raise exception 'История доступна владельцам'; end if;
  select coalesce(jsonb_agg(to_jsonb(t) order by t.id desc),'[]'::jsonb) into result from (
   select h.id,h.previous_owner,h.next_owner,h.at,h.price,h.swapped_for::text from exstra_xrc_v268.history h
    where h.record=rid order by h.id desc limit 60
  ) t;
  return jsonb_build_object('history',result);
 end if;
 if p_request is null then raise exception 'Нет идентификатора операции'; end if;
 -- A retry waits for the first transaction. A rolled back write leaves no receipt.
 insert into exstra_xrc_v268.receipts values(who,p_request,jsonb_build_array(p_action,p_data)) on conflict do nothing;
 if not found then
  select r.operation into previous from exstra_xrc_v268.receipts r where r.actor=who and r.request_id=p_request;
  if previous is distinct from jsonb_build_array(p_action,p_data) then raise exception 'Идентификатор уже использован'; end if;
  return jsonb_build_object('ok',true);
 end if;
 if p_action='swap' then
  offered:=(p_data->>'offered')::bigint;
  if offered is null or offered=rid then raise exception 'Выбери второй подарок'; end if;
 end if;
 if p_action='buy' then
  select l.seller into seller_nick from exstra_xrc_v268.listings l where l.record=rid;
  if seller_nick is null or seller_nick=who then raise exception 'Лот недоступен'; end if;
  insert into public.exstra_wallets_v197(nick) select nick from public.users where nick in(who,seller_nick) order by nick on conflict do nothing;
  perform 1 from public.exstra_wallets_v197 where nick in(who,seller_nick) order by nick for update;
 end if;
 -- All paths lock the gift(s) first in the same order, then check the current listing.
 perform 1 from public.user_gifts g where g.id in (rid,offered) order by g.id for update;
 select * into rec from public.user_gifts where id=rid;
 if not found or not (rec.limited or rec.rarity in ('rare','epic','legendary','mythic')) then raise exception 'Это не XRC'; end if;
 select * into lot from exstra_xrc_v268.listings where record=rid for update;
 if p_action='list' then
  if who<>rec.owner_nick or lot.record is not null then raise exception 'Подарок недоступен для размещения'; end if;
  asking:=(p_data->>'price')::bigint;
  wanted_id:=p_data->>'wanted';
  if (asking is null)=(wanted_id is null) or asking not between 1 and 1000000000 then
   raise exception 'Выбери один вариант: цену в Лунах или обмен';
  end if;
  if wanted_id is not null and not exists(select from public.moon_gifts g where g.id=wanted_id and (g.limited or g.rarity in ('rare','epic','legendary','mythic'))) then
   raise exception 'Недоступная серия для обмена';
  end if;
  insert into exstra_xrc_v268.listings(record,seller,price,wanted) values(rid,who,asking,wanted_id);
 else
  if lot.record is null or lot.seller<>rec.owner_nick or lot.token is distinct from (p_data->>'token')::uuid then
   raise exception 'Лот изменился. Обнови витрину';
  end if;
  if p_action='cancel' then
   if who<>lot.seller then raise exception 'Снять лот может только владелец'; end if;
  else
   if who=lot.seller then raise exception 'Это твой подарок'; end if;
   if p_action='buy' then
    if seller_nick<>lot.seller or lot.price is null or lot.price is distinct from (p_data->>'price')::bigint then
     raise exception 'Проверь цену на витрине';
    end if;
    if who<>'creator' then
     update public.exstra_wallets_v197 set balance=balance-lot.price where nick=who and balance>=lot.price;
     if not found then raise exception 'Недостаточно Лун'; end if;
    end if;
    update public.exstra_wallets_v197 set balance=balance+lot.price where nick=lot.seller;
    if not found then raise exception 'Кошелёк продавца недоступен'; end if;
    insert into public.exstra_wallet_ledger_v197(actor,target,amount,kind,note,gift_id)
     values(who,lot.seller,lot.price,'transfer','XRC №'||rid||' · '||left(rec.gift_name,70),rec.gift_id);
   else
    select * into swap_rec from public.user_gifts where id=offered;
    if not found or swap_rec.owner_nick<>who or swap_rec.gift_id is distinct from lot.wanted
      or not (swap_rec.limited or swap_rec.rarity in ('rare','epic','legendary','mythic'))
      or exists(select from exstra_xrc_v268.listings where record=offered) then
     raise exception 'Для обмена нужен свободный экземпляр указанной серии';
    end if;
    update public.user_gifts set owner_nick=lot.seller,message='' where id=offered;
    insert into exstra_xrc_v268.history(record,previous_owner,next_owner,swapped_for,original_caption)
     values(offered,who,lot.seller,rid,nullif(swap_rec.message,''));
   end if;
   update public.user_gifts set owner_nick=who,message='' where id=rid;
   delete from exstra_gift_events_v257.featured where gift_record in (rid,offered);
   insert into exstra_xrc_v268.history(record,previous_owner,next_owner,price,swapped_for,original_caption)
    values(rid,lot.seller,who,lot.price,offered,nullif(rec.message,''));
  end if;
  delete from exstra_xrc_v268.listings where record=rid;
 end if;
 return jsonb_build_object('ok',true);
end $$;
revoke all on function public.exstra_xrc_v268(text,text,text,jsonb,uuid) from public;
grant execute on function public.exstra_xrc_v268(text,text,text,jsonb,uuid) to anon,authenticated;
commit;
notify pgrst,'reload schema';
