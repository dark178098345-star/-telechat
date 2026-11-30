-- Install before deploying the registration notice in index.html.
-- The first run adds @creator to existing accounts, including accounts that
-- might previously have unfollowed (the old table has no opt-out history).
-- Afterwards unfollowing remains permanent unless the person follows again.
begin;

create or replace function public.exstra_creator_follow_on_signup_v242()
returns trigger
language plpgsql
security definer
set search_path = ''
as $body$
begin
  if new.nick <> 'creator' then
    insert into public.user_follows (follower_nick, following_nick, created_at)
    select new.nick, u.nick, floor(extract(epoch from statement_timestamp()) * 1000)::bigint
    from public.users u
    where u.nick = 'creator'
    on conflict do nothing;
  end if;
  return new;
end;
$body$;

revoke all on function public.exstra_creator_follow_on_signup_v242() from public, anon, authenticated;

do $migration$
begin
  -- Serialize installations with each other and with concurrent registrations.
  lock table public.users in share row exclusive mode;
  if exists (
    select 1 from pg_catalog.pg_trigger
    where tgrelid = 'public.users'::regclass and tgname = 'exstra_creator_follow_on_signup_v242' and not tgisinternal
  ) then
    return;
  end if;
  if not exists (select 1 from public.users where nick = 'creator') then
    raise exception 'Cannot install default follows: @creator is missing';
  end if;

  create trigger exstra_creator_follow_on_signup_v242 after insert on public.users
    for each row execute function public.exstra_creator_follow_on_signup_v242();

  insert into public.user_follows (follower_nick, following_nick, created_at)
  select u.nick, 'creator', floor(extract(epoch from statement_timestamp()) * 1000)::bigint
  from public.users u
  where u.nick <> 'creator'
    and not exists (
      select 1 from public.user_follows f where f.follower_nick = u.nick and f.following_nick = 'creator'
    )
  on conflict do nothing;
end;
$migration$;

commit;
