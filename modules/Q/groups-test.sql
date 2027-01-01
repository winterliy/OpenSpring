-- Disposable empty cluster only. Do not run against Supabase.
\set ON_ERROR_STOP on
begin;
create role anon;
create role authenticated;
create schema auth;
create schema wiki_private;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql as $$select current_setting('q.test_uid')::uuid$$;
create function wiki_private.portal_actor() returns text language sql as $$select 'fixture-'||auth.uid()::text$$;
create table wiki_private.editors(user_id uuid primary key,alias text unique,blocked boolean default false);
\ir groups.draft.sql
insert into auth.users values ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002');
insert into wiki_private.editors(user_id,alias) values ('00000000-0000-0000-0000-000000000002','guest');
set local role authenticated;
set local q.test_uid='00000000-0000-0000-0000-000000000001';
do $$
declare r uuid;
begin
  r:=(public.q_conversation(null,'create','{"title":"room","aliases":["guest"]}')->>'room')::uuid;
  perform public.q_conversation(r,'post','message');
  if jsonb_array_length(public.q_conversation(r,'read'))<>1 then raise exception 'read failed'; end if;
  begin
    perform * from wiki_private.q_messages;
    raise exception 'direct access';
  exception when insufficient_privilege then null;
  end;
  perform set_config('q.test_uid','00000000-0000-0000-0000-000000000002',true);
  if (public.q_conversation(null,'list')->0->>'invited') is distinct from 'true' then
    raise exception 'invitation missing';
  end if;
  begin
    perform public.q_conversation(r,'read');
    raise exception 'read before accepting';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.q_conversation(r,'post','early');
    raise exception 'post before accepting';
  exception when insufficient_privilege then null;
  end;
  perform pg_sleep(0.002);
  perform public.q_conversation(r,'accept');
  if public.q_conversation(r,'read')<>'[]'::jsonb then raise exception 'pre-join history'; end if;
  perform public.q_conversation(r,'post','reply');
  if jsonb_array_length(public.q_conversation(r,'read'))<>1 then raise exception 'joined history'; end if;
  perform public.q_conversation(r,'leave');
  if public.q_conversation(null,'list')<>'[]'::jsonb then raise exception 'left room visible'; end if;
  begin
    perform public.q_conversation(r,'accept');
    raise exception 'accepted old invite';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.q_conversation(r,'read');
    raise exception 'read after leaving';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.q_conversation(r,'post','another');
    raise exception 'post after leaving';
  exception when insufficient_privilege then null;
  end;
  perform set_config('q.test_uid','00000000-0000-0000-0000-000000000003',true);
  begin
    perform public.q_conversation(r,'read');
    raise exception 'outsider read';
  exception when insufficient_privilege then null;
  end;
end $$;
rollback;
