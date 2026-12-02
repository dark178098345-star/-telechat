'use strict';
const assert=require('node:assert/strict'),{readFileSync}=require('node:fs'),{join}=require('node:path');
const {PGlite}=require(process.env.EXSTRA_PGLITE_MODULE||'@electric-sql/pglite');
const read=f=>readFileSync(join(__dirname,'..',f),'utf8'),db=new PGlite();
const query=async(sql,args)=>(await db.query(sql,args)).rows;
async function activity(nick,action,data={}){
 const rows=await query('select public.exstra_gift_activity_v257($1,$2,$3,$4) value',[nick,nick+'-test',action,data]);return rows[0].value;
}
async function operation(action,data,token='26586c05-7f5d-4600-bb67-7e850795d610'){
 const rows=await query("select public.exstra_wallet_v197('alice','alice-test',$1,$2,$3) value",[action,data,token]);return rows[0].value;
}
(async()=>{
 await db.exec("create role anon;create role authenticated;create role service_role;create publication supabase_realtime;create table public.users(nick text primary key,pass text not null);insert into public.users values ('alice','alice-test'),('bob','bob-test'),('chris','chris-test');");
 for(const file of ['supabase-moons-v20.sql','supabase-wallet-v197.sql','supabase-gifts-gray-spectrum-v256.sql','supabase-gift-experience-v257.sql','supabase-gift-experience-v257.sql'])await db.exec(read(file));
 await db.exec("insert into public.exstra_wallets_v197(nick,balance) values ('alice',20000) on conflict(nick) do update set balance=20000");
 const from=Date.now()-60000,giftData={target:'bob',gift:'orbit_crown',note:'Только для тебя'};
 const gift=await operation('gift',giftData);
 assert.deepEqual(await operation('gift',giftData),gift);
 await operation('transfer',{target:'bob',amount:3,note:'Сдача'},'26586c05-7f5d-4600-bb67-7e850795d611');
 const received=await activity('bob','feed',{peer:'alice',after:from});
 assert.deepEqual(received.dm.map(g=>g.kind),['gift','transfer']);
 assert.equal(received.dm[0].gift_record,gift.gift_record);
 assert.equal(received.dm[0].note,giftData.note);assert.equal(received.incoming.length,2);
 assert.equal((await activity('alice','feed',{peer:'bob',after:from})).incoming.length,0);
 assert.deepEqual((await activity('chris','feed',{peer:'alice',after:from})).dm,[]);
 await assert.rejects(activity('alice','pin',{record:gift.gift_record}),/Подарок не найден/);
 await assert.rejects(activity('chris','pin',{record:gift.gift_record}),/Подарок не найден/);
 assert.deepEqual(await activity('bob','pin',{record:gift.gift_record}),{ok:true});
 await db.exec('set role anon');
 await assert.rejects(query('select * from exstra_gift_events_v257.activity'),/permission denied/);
 await assert.rejects(query("select public.exstra_gift_activity_v257('bob','wrong','feed','{}')"),/Войди в аккаунт/);
 const [{gift:featured}]=await query("select public.exstra_featured_gift_v257('bob') gift");
 assert.deepEqual(Object.keys(featured).sort(),['id','name','theme']);
 assert.equal(featured.id,'orbit_crown');
 await db.exec('reset role');
 await activity('bob','unpin',{record:gift.gift_record});
 assert.equal((await query("select public.exstra_featured_gift_v257('bob') gift"))[0].gift,null);
 console.log('PASS wallet events: authentic gifts and transfers, idempotent purchase, DM privacy, existing balances, owner-only pin and minimal public metadata.');
})().finally(()=>db.close()).catch(e=>{console.error(e);process.exitCode=1;});
