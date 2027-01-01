-- Only in a disposable empty PostgreSQL database.
\set ON_ERROR_STOP on
begin;
create schema auth;
create schema wiki_private;
create role anon;
create role authenticated;
create table auth.users(id uuid primary key);
insert into auth.users values (gen_random_uuid()),(gen_random_uuid()),(gen_random_uuid());
select id as reporter from auth.users limit 1 \gset
select id as staff from auth.users where id<>:'reporter' limit 1 \gset
select id as outsider from auth.users where id not in (:'reporter',:'staff') \gset
create table wiki_private.admins(user_id uuid);
insert into wiki_private.admins values(:'staff');
create table wiki_private.audit(actor uuid,action text,target text);
create function auth.uid() returns uuid language sql as $$select current_setting('x.actor')::uuid$$;
create function wiki_private.native_account(uuid) returns boolean language sql as $$select true$$;
create function wiki_private.is_admin() returns boolean language sql as $$select exists(select from wiki_private.admins where user_id=auth.uid())$$;
grant usage on schema wiki_private to authenticated;
\ir reports.sql
set role authenticated;
set x.actor=:'reporter';
select public.wiki_reports('submit',subject=>'test',reason=>repeat('a',1000))->>'id' as ticket \gset
set x.ticket=:'ticket';
set x.actor=:'outsider';
do $$ begin
 assert public.wiki_reports('mine')='[]'::jsonb;
 begin perform public.wiki_reports('queue');raise exception 'queue leak'; exception when insufficient_privilege then null; end;
 begin perform public.wiki_reports('read',current_setting('x.ticket')::uuid);raise exception 'detail leak'; exception when no_data_found then null; end;
end $$;
set x.actor=:'staff';
select public.wiki_reports('claim',:'ticket',expected=>'open')->>'assignment';
reset role;
insert into wiki_private.admins values(:'outsider');
set role authenticated;
set x.actor=:'outsider';
do $$ begin
 perform public.wiki_reports('resolve',current_setting('x.ticket')::uuid,reason=>'race',expected=>'open');
 raise exception 'claim ignored';
exception when raise_exception then if sqlerrm <> 'STALE' then raise; end if; end $$;
set x.actor=:'staff';
select public.wiki_reports('resolve',:'ticket',reason=>'answer',expected=>'open')->>'phase';
set x.actor=:'reporter';
select public.wiki_reports('appeal',:'ticket',reason=>'appeal',expected=>'resolved')->>'phase';
set x.actor=:'staff';
select public.wiki_reports('resolve',:'ticket',reason=>'final',expected=>'appealed')->>'phase';
do $$ declare r jsonb:=public.wiki_reports('read',current_setting('x.ticket')::uuid);
begin
 assert jsonb_array_length(r->'history')=4 and r->>'phase'='final' and not r?'owner_id';
 assert not (public.wiki_reports('queue')->0?'history');
 raise notice 'detail % bytes vs summary % bytes',octet_length(r::text),octet_length(public.wiki_reports('queue')::text);
end $$;
reset role;
do $$begin assert (select count(*) from wiki_private.audit)=3; end$$;
insert into wiki_private.reports(owner_id,target,phase,history,updated_at)
 select :'reporter','same time','open','[]','2020-01-01' from generate_series(1,21);
set role authenticated;
do $$ declare first_page jsonb:=public.wiki_reports('queue'); later jsonb;
begin
 later:=public.wiki_reports('queue',ticket=>(first_page->19->>'id')::uuid,prior=>(first_page->19->>'updated_at')::timestamptz);
 assert jsonb_array_length(later)=2 and later->0=first_page->20;
end $$;
rollback;
