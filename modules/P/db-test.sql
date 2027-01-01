-- Run only on disposable local PostgreSQL. No production identities.
\set ON_ERROR_STOP on
begin;
create role anon;
create role authenticated;
create schema auth;
create schema wiki_private;
create table auth.users(id uuid primary key,email_confirmed_at timestamptz default now(),is_anonymous boolean default false,deleted_at timestamptz,banned_until timestamptz);
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
create table wiki_private.editors(user_id uuid primary key, alias text unique default gen_random_uuid()::text,blocked boolean default false);
create table wiki_private.admins(user_id uuid);
create table wiki_private.audit(actor uuid,action text,target text);
create function wiki_private.native_account(uuid) returns boolean language sql as $$select $1 is not null$$;
create function wiki_private.is_admin() returns boolean language sql as $$select false$$;
grant usage on schema auth,wiki_private to authenticated,anon;
\ir ../../supabase/migrations/20270101120249_member_portal.sql
\ir ../../supabase/migrations/20270101120759_community_spaces.sql
\ir community.sql
insert into auth.users(id) values ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002'),('00000000-0000-0000-0000-000000000003');
insert into wiki_private.editors(user_id,alias) select id,right(id::text,1) from auth.users;
set local test.uid='00000000-0000-0000-0000-000000000001';
insert into public.community_spaces(id,title,kind) values ('00000000-0000-0000-0000-000000000011','Test','cafe'),('00000000-0000-0000-0000-000000000012','Blog','blog');
set local role authenticated;
select space_action('00000000-0000-0000-0000-000000000011','approval','true');
set local test.uid='00000000-0000-0000-0000-000000000002';
select space_action('00000000-0000-0000-0000-000000000011','apply');
do $$begin
 if not (space_action('00000000-0000-0000-0000-000000000011','state') @> '{"pending":true,"member":false}') then raise exception 'pending status';end if;
 perform space_action('00000000-0000-0000-0000-000000000011','withdraw');
 if not (space_action('00000000-0000-0000-0000-000000000011','state') @> '{"pending":false,"member":false}') then raise exception 'withdraw status';end if;
 perform space_action('00000000-0000-0000-0000-000000000011','apply');
 begin insert into space_members(space_id) values('00000000-0000-0000-0000-000000000011'); raise exception 'direct join succeeded';exception when insufficient_privilege then null;end;
 begin insert into wiki_posts(category,space_id,subject,body) values('cafe','00000000-0000-0000-0000-000000000011','test','pending');raise exception 'pending write';exception when insufficient_privilege then null;end;
 begin perform space_action('00000000-0000-0000-0000-000000000011','accept','2');raise exception 'self approval';exception when insufficient_privilege then null;end;
end$$;
set local test.uid='00000000-0000-0000-0000-000000000001';
select space_action('00000000-0000-0000-0000-000000000011','roster');
select space_action('00000000-0000-0000-0000-000000000011','accept','2');
select space_action('00000000-0000-0000-0000-000000000011','promote','2');
select space_action('00000000-0000-0000-0000-000000000012','skin','forest');
select space_action('00000000-0000-0000-0000-000000000012','schedule',(now()+interval '2 hours')::text,'future','secret');
select space_action('00000000-0000-0000-0000-000000000012','queue')->0->>'id' as scheduled \gset
select set_config('test.future',:'scheduled',true);
set local test.uid='00000000-0000-0000-0000-000000000003';
select space_action('00000000-0000-0000-0000-000000000011','apply');
do $$begin
 begin insert into wiki_posts(category,parent,subject,body) values('blog',current_setting('test.future')::uuid,'','early');raise exception 'premature reply';exception when insufficient_privilege then null;end;
 begin perform space_action('00000000-0000-0000-0000-000000000012','cancel',current_setting('test.future'));raise exception 'foreign cancel';exception when insufficient_privilege then null;end;
end$$;
set local test.uid='00000000-0000-0000-0000-000000000002';
select space_action('00000000-0000-0000-0000-000000000011','accept','3');
do $$begin
 begin perform space_action('00000000-0000-0000-0000-000000000011','promote','3');raise exception 'staff promotion';exception when insufficient_privilege then null;end;
 begin delete from wiki_posts; raise exception 'direct deletion';exception when insufficient_privilege then null;end;
end$$;
insert into wiki_posts(category,space_id,subject,body) values('cafe','00000000-0000-0000-0000-000000000011','visible',repeat('가',6000));
set local role anon;
do $$begin
 if (select count(*) from wiki_posts)<>1 or (select count(*) from space_feed_preview)<>1 or (select length(body) from space_feed_preview)<>200 then raise exception 'visibility or preview'; end if;
end$$;
set local role authenticated;
set local test.uid='00000000-0000-0000-0000-000000000001';
select space_action('00000000-0000-0000-0000-000000000012','cancel',current_setting('test.future'));
set local role postgres;
set local test.uid='00000000-0000-0000-0000-000000000002';
insert into public.community_spaces(id,title,kind) values ('00000000-0000-0000-0000-000000000013','Blog2','blog');
set local role authenticated;
select space_action('00000000-0000-0000-0000-000000000012','follow');
set local test.uid='00000000-0000-0000-0000-000000000001';
do $$begin
 if (space_action('00000000-0000-0000-0000-000000000013','follow')->>'reciprocal')::boolean is not true then raise exception 'mutual not recognized';end if;
end$$;
reset role;
update wiki_private.editors set blocked=true where alias='2';
set local test.uid='00000000-0000-0000-0000-000000000002';
set local role authenticated;
do $$begin
 begin perform space_action('00000000-0000-0000-0000-000000000011','roster');raise exception 'blocked staff';exception when insufficient_privilege then null;end;
end$$;
do $$begin
 begin insert into space_members(space_id) values('00000000-0000-0000-0000-000000000013'); raise exception 'blocked member joined';exception when insufficient_privilege then null;end;
end$$;
reset role;
insert into auth.users(id) values ('00000000-0000-0000-0000-000000000004');
set local test.uid='00000000-0000-0000-0000-000000000004';
set local role authenticated;
insert into space_members(space_id) values('00000000-0000-0000-0000-000000000013');
reset role;
do $$begin
 if not exists(select from wiki_private.editors where user_id=auth.uid()) then raise exception 'missing first membership alias';end if;
end$$;
-- Backdated creation timestamps keep the ordinary post rate limit intact.
reset role;
set local test.uid='00000000-0000-0000-0000-000000000001';
insert into public.wiki_posts(space_id,category,subject,body,created_at,publish_at)
select '00000000-0000-0000-0000-000000000012','blog','queued-'||n,'test',now()-interval '2 days',now()+interval '2 hours'
from generate_series(1,52) n;
insert into public.wiki_posts(space_id,category,subject,body,created_at,publish_at) values
('00000000-0000-0000-0000-000000000012','blog','recent release','shown',now()-interval '2 days',now()-interval '1 minute'),
('00000000-0000-0000-0000-000000000012','blog','ordinary','shown',now()-interval '1 day',null);
set local role authenticated;
do $$
declare
 room uuid:='00000000-0000-0000-0000-000000000012';
 first_page jsonb:=space_action(room,'queue','0');
 last_page jsonb:=space_action(room,'queue','50');
begin
 if jsonb_array_length(first_page)<>51 or jsonb_array_length(last_page)<>2 or
    first_page->50 is distinct from last_page->0 or last_page->0=last_page->1 or
    space_action(room,'queue','52')<>'[]'::jsonb then raise exception 'queue page boundary';end if;
 begin
   perform space_action(room,'queue','-1');
   raise exception 'negative offset accepted';
 exception when raise_exception then
   if sqlerrm<>'INVALID_OFFSET' then raise;end if;
 end;
 begin delete from wiki_posts where subject='recent release';raise exception 'owner directly deleted a release';exception when insufficient_privilege then null;end;
end$$;
set local role anon;
set local test.uid='';
do $$begin
 if (select array_agg(subject order by created_at desc) from public.space_topics where category='blog')
   is distinct from array['recent release','ordinary'] then raise exception 'release order or embargo';end if;
 begin delete from wiki_posts;raise exception 'anonymous deletion';exception when insufficient_privilege then null;end;
end$$;
rollback;
