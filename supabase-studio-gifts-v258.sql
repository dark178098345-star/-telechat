-- Reclassify seven existing gifts; only the four Gray Spectrum prices rise.
-- Previously received gifts and ledger entries retain their saved price and rarity.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '30s';

do $$
declare target_count integer;
begin
 select count(*) into target_count from public.moon_gifts
 where id in ('void_guitar','orbit_crown','nova_heart','quiet_cassette','smoky_quartz','dusk_moth','chrome_rose')
   and limited=false;
 if target_count<>7 then
  raise exception 'Для обновления нужны все семь постоянных подарков. Каталог не изменён.';
 end if;
 update public.moon_gifts set rarity='rare',
  price=case id
   when 'quiet_cassette' then 260000
   when 'smoky_quartz' then 275000
   when 'dusk_moth' then 289000
   when 'chrome_rose' then 299000
   else price
  end
 where id in ('void_guitar','orbit_crown','nova_heart','quiet_cassette','smoky_quartz','dusk_moth','chrome_rose')
   and limited=false;
end $$;

-- Reject stale/legacy confirmations instead of charging an unexpectedly higher
-- amount. A failure here rolls back the original wallet debit and all side effects.
create or replace function exstra_gift_events_v257.check_studio_quote_v258()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.gift_id in ('quiet_cassette','smoky_quartz','dusk_moth','chrome_rose')
    and current_setting('exstra.gift_quote_v258',true) is distinct from (new.gift_id||':'||new.price::text) then
  raise exception 'Цена подарка изменилась. Обнови каталог и подтверди новую цену.';
 end if;
 return new;
end $$;
revoke all on function exstra_gift_events_v257.check_studio_quote_v258() from public, anon, authenticated, service_role;
create or replace trigger exstra_studio_gift_quote_v258 before insert on public.user_gifts
 for each row execute function exstra_gift_events_v257.check_studio_quote_v258();

create or replace function public.exstra_gift_send_v258(p_nick text,p_pass text,p_action text,p_data jsonb,p_request uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare gift text; amount bigint; result jsonb; previous text;
begin
 gift:=p_data->>'gift';
 if p_action is distinct from 'gift' or gift is null or gift not in ('quiet_cassette','smoky_quartz','dusk_moth','chrome_rose')
  or coalesce(p_data->>'expected_price','') !~ '^[1-9][0-9]{0,9}$' then
  raise exception 'Не удалось подтвердить цену подарка. Обнови каталог.';
 end if;
 select price into amount from public.moon_gifts where id=gift for share;
 if amount is distinct from (p_data->>'expected_price')::bigint then
  raise exception 'Цена подарка изменилась. Обнови каталог и подтверди новую цену.';
 end if;
 previous:=current_setting('exstra.gift_quote_v258',true);
 perform set_config('exstra.gift_quote_v258',gift||':'||amount::text,true);
 result:=public.exstra_wallet_v197(p_nick,p_pass,p_action,p_data,p_request);
 perform set_config('exstra.gift_quote_v258',coalesce(previous,''),true);
 return result;
end $$;
revoke all on function public.exstra_gift_send_v258(text,text,text,jsonb,uuid) from public;
grant execute on function public.exstra_gift_send_v258(text,text,text,jsonb,uuid) to anon, authenticated;

commit;
notify pgrst,'reload schema';
