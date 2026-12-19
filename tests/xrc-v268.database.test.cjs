'use strict';
const {PGlite}=require('@electric-sql/pglite');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const db=new PGlite();
const rows=async(sql,args=[])=>(await db.query(sql,args)).rows;
const rpc=async(who,act,data={},request=crypto.randomUUID(),pass='test')=>
 (await rows('select public.exstra_xrc_v268($1,$2,$3,$4,$5) as v',[who,pass,act,data,request]))[0].v;
(async()=>{
 await db.exec("create role anon;create role authenticated;create role service_role;create publication supabase_realtime;create table public.users(nick text primary key,pass text not null);insert into public.users values ('alice','test'),('bob','test'),('mira','test')");
 const load=file=>db.exec(fs.readFileSync(path.resolve(__dirname,'..',file),'utf8'));
 for(const file of ['supabase-moons-v20.sql','supabase-wallet-v197.sql','supabase-gifts-gray-spectrum-v256.sql','supabase-gift-experience-v257.sql'])await load(file);
 await db.exec(`insert into public.user_gifts(owner_nick,sender_nick,gift_id,gift_name,gift_icon,price,rarity,theme,limited,message,created_at)
  select * from (values ('alice','mira','chrome_rose','Роза','*',100,'rare','silver',false,'личная подпись',1),
   ('bob','mira','nova_heart','Сердце','*',100,'rare','silver',false,'',2),
   ('alice','mira','nova_heart','Сердце','*',100,'common','silver',false,'',3),
   ('alice','mira','quiet_cassette','Кассета','*',100,'rare','silver',false,'',4)) v;
   insert into exstra_gift_events_v257.featured(nick,gift_record) values ('alice',1);`);
 await load('supabase-studio-gifts-v258.sql');
 await load('supabase-xrc-v268.sql');await load('supabase-xrc-v268.sql');
 await db.exec('set role anon');
 await assert.rejects(rows('select * from exstra_xrc_v268.listings'),/permission denied/);
 await assert.rejects(rpc('bob','market',{},null,'bad'),/заново/);
 assert.equal((await rpc('alice','mine')).items.length,2);
 assert.deepEqual((await rpc('alice','mine',{serial:'1'})).items.map(i=>i.serial),['1']);
 await assert.rejects(rpc('bob','list',{serial:'1',price:10}),/недоступен/);
 await assert.rejects(rpc('alice','list',{serial:'3',price:10}),/не XRC/);
 await assert.rejects(rpc('alice','list',{serial:'1',price:0}),/цену/);
 await rpc('alice','list',{serial:'1',price:90});
 const offer=async()=>{const m=(await rpc('bob','market')).items[0];assert(!('message' in m));return {serial:m.serial,token:m.token,price:m.price};};
 const old=await offer();
 await assert.rejects(rpc('bob','buy',old),/Недостаточно/);
 await assert.rejects(rpc('bob','cancel',old),/владелец/);
 await rpc('alice','cancel',old);
 await rpc('alice','list',{serial:'1',price:20});
 const current=await offer(),id=crypto.randomUUID();
 await assert.rejects(rpc('bob','buy',old),/изменился/);
 await assert.rejects(rpc('bob','buy',{...current,price:1}),/цену/);
 await assert.rejects(rpc('alice','buy',current),/недоступен/);
 await rpc('bob','buy',current,id);await rpc('bob','buy',current,id);
 await assert.rejects(rpc('bob','buy',old,id),/уже использован/);
 await assert.rejects(rpc('mira','buy',current),/недоступен/);
 await assert.rejects(rpc('mira','history',{serial:'1'}),/владельцам/);
 assert.equal((await rpc('alice','history',{serial:'1'})).history[0].price,20);
 assert.equal((await rows('select message from public.user_gifts where id=1'))[0].message,'');
 assert(!JSON.stringify(await rpc('bob','history',{serial:'1'})).includes('личная подпись'));
 await rpc('alice','list',{serial:'4',wanted:'nova_heart'});
 const swap=await offer();
 await assert.rejects(rpc('bob','swap',{...swap,offered:'1'}),/экземпляр/);
 await rpc('bob','list',{serial:'2',price:5});
 await assert.rejects(rpc('bob','swap',{...swap,offered:'2'}),/экземпляр/);
 const own=(await rpc('bob','mine')).items.find(i=>i.serial==='2');
 await rpc('bob','cancel',{serial:'2',token:own.token});
 await rpc('bob','swap',{...swap,offered:'2'});
 assert.equal((await rpc('bob','history',{serial:'4'})).history[0].swapped_for,'2');
 assert.deepEqual((await rpc('alice','mine')).items.map(i=>i.serial),['2']);
 assert.deepEqual((await rpc('bob','mine')).items.map(i=>i.serial),['4','1']);
 await db.exec('reset role');
 assert.equal((await rows('select original_caption from exstra_xrc_v268.history where record=1'))[0].original_caption,'личная подпись');
 assert.deepEqual((await rows("select balance::int from public.exstra_wallets_v197 where nick in ('alice','bob') order by nick")).map(r=>r.balance),[70,30]);
 assert.equal((await rows('select * from exstra_gift_events_v257.featured')).length,0);
 assert.equal((await rows('select * from public.exstra_wallet_ledger_v197')).length,1);
 console.log('PASS XRC: RLS, quotes, ownership, retry, debit/credit, swap, privacy, unpin and history');
})().finally(()=>db.close()).catch(e=>{console.error(e.message,e.where);process.exitCode=1;});
