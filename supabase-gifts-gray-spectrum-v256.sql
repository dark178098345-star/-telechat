-- Серый спектр: четыре постоянных подарка, без изменений старых позиций.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '30s';
insert into public.moon_gifts(id,name,icon,price,rarity,theme,limited,available_until,sort_order) values
('quiet_cassette','Кассета «Тишина»','✦',45,'common','graphite',false,null,26),
('smoky_quartz','Дымчатый кварц','✦',75,'rare','graphite',false,null,27),
('dusk_moth','Сумеречный мотылёк','✦',110,'rare','silver',false,null,28),
('chrome_rose','Хромовая роза','✦',160,'rare','silver',false,null,29)
on conflict (id) do nothing;
commit;
