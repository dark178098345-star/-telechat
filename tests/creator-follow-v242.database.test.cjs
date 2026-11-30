'use strict';
const {strict:assert}=require('node:assert');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {PGlite}=require(process.env.EXSTRA_PGLITE_MODULE||'@electric-sql/pglite');
const migration=readFileSync(join(__dirname,'..','supabase-creator-follow-v242.sql'),'utf8');
const db=new PGlite();

async function follows(){
 return (await db.query('select follower_nick,following_nick from public.user_follows order by 1,2')).rows
  .map(({follower_nick,following_nick})=>follower_nick+'→'+following_nick);
}
(async()=>{try{
 await db.exec(`
  create role anon;
  create role authenticated;
  create table public.users(nick text primary key);
  create table public.user_follows(
   follower_nick text references public.users(nick),
   following_nick text references public.users(nick),
   created_at bigint not null,
   primary key(follower_nick,following_nick),
   check(follower_nick<>following_nick)
  );
  alter table public.user_follows enable row level security;
  grant insert on public.users to anon;
  insert into public.users values ('ana'),('bob');
  insert into public.user_follows values ('ana','bob',500);
 `);
 await assert.rejects(db.exec(migration),/@creator is missing/);
 await db.exec('rollback');
 assert.deepEqual(await follows(),['ana→bob']);
 await db.exec("insert into public.users values ('creator');insert into public.user_follows values ('bob','creator',600);");
 await db.exec(migration);
 assert.deepEqual(await follows(),['ana→bob','ana→creator','bob→creator']);
 assert.equal(Number((await db.query("select created_at from public.user_follows where follower_nick='bob'")).rows[0].created_at),600);
 assert.equal((await db.query("select has_function_privilege('anon','public.exstra_creator_follow_on_signup_v242()','EXECUTE') as can_invoke")).rows[0].can_invoke,false);
 await db.exec("set role anon;insert into public.users values ('new_user');reset role;");
 assert.deepEqual(await follows(),['ana→bob','ana→creator','bob→creator','new_user→creator']);
 await db.exec("delete from public.user_follows where follower_nick='ana' and following_nick='creator'");
 await db.exec(migration);
 assert.deepEqual(await follows(),['ana→bob','bob→creator','new_user→creator'],'Reapplying the migration cannot restore an opted-out follow');
 console.log('PASS creator subscription: atomic preflight, initial backfill, existing timestamp, future registration, no self-follow, restricted trigger, unfollow survives rerun');
}finally{await db.close();}})().catch(error=>{console.error(error);process.exitCode=1;});
