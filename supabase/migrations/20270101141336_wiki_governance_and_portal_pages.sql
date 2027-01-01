create table public.page_state (
 title text primary key, removed boolean not null default false, destination text, changed timestamptz not null default now()
);
create table wiki_private.page_acl(title text primary key, editors text[] not null);
create table wiki_private.preferences(owner uuid primary key references auth.users on delete cascade, payload jsonb not null, version int not null);
create table public.public_profiles(alias text primary key,nickname text not null check(length(nickname) between 1 and 32), bio text not null check(length(bio)<=400), picture text not null check(length(picture)<=90000 and (picture='' or picture ~ '^data:image/jpeg;base64,[a-zA-Z0-9+/=]+$')));
alter table public.page_state enable row level security;
alter table wiki_private.page_acl enable row level security;
alter table wiki_private.preferences enable row level security;
alter table public.public_profiles enable row level security;
revoke all on public.page_state,public.public_profiles,wiki_private.page_acl,wiki_private.preferences from public,anon,authenticated;
grant select on public.page_state,public.public_profiles to anon,authenticated;
create policy visible_state on public.page_state for select using(true);
create policy visible_profile on public.public_profiles for select using(true);
create or replace view public.wiki_current with(security_invoker=true) as
select distinct on(w.title) w.title,w.revision,
case when s.destination is null then w.source else E'---\ntitle: '||w.title||E'\n---\n#넘겨주기 '||s.destination end as source,
w.summary,w.author,w.edited_at from public.wiki_revisions w left join public.page_state s using(title)
where not coalesce(s.removed,false) order by w.title,w.revision desc;

create function wiki_private.page_gate() returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock(hashtextextended(new.title,0));
 if exists(select from public.page_state where title=new.title and (removed or destination is not null)) then raise exception 'EDIT_LOCKED';end if;
 if exists(select from wiki_private.page_acl a where a.title=new.title and not exists(select from wiki_private.editors e where e.user_id=auth.uid() and e.alias=any(a.editors))) and not wiki_private.is_admin() then raise exception 'EDIT_LOCKED';end if;
 return new;
end $$;
revoke all on function wiki_private.page_gate() from public,anon,authenticated;
create trigger before_page_state before insert on public.wiki_revisions for each row execute function wiki_private.page_gate();

create function public.page_manage(task text, page_name text default '', argument text default '', expected int default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare old public.wiki_revisions; allowed text[]; target text:=btrim(argument);
begin
 if not wiki_private.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 if task='status' then return jsonb_build_object(
 'trash',coalesce((select jsonb_agg(title order by changed desc) from public.page_state where removed),'[]'),
 'rules',coalesce((select jsonb_object_agg(title,editors) from wiki_private.page_acl),'{}'),
 'pages',(select count(*) from public.wiki_current),'edits',(select count(*) from public.wiki_revisions),
 'contributors',(select count(distinct author) from public.wiki_revisions),
 'bytes',(select sum(octet_length(source)) from public.wiki_revisions),
 'posts',(select count(*) from public.portal_entries),
 'week',(select count(*) from public.wiki_revisions where edited_at>=now()-interval '7 days'));end if;
 perform pg_advisory_xact_lock(hashtextextended(page_name,0));
 select * into old from public.wiki_revisions where title=page_name order by revision desc limit 1;
 if not found or (expected is not null and old.revision<>expected) then raise exception 'STALE_REVISION';end if;
 if task='restore' then
 delete from public.page_state where title=page_name and removed;
 if not found then raise exception 'MISSING';end if;
 elsif exists(select from public.page_state where title=page_name) then raise exception 'ARCHIVED';
 elsif task='trash' then insert into public.page_state(title,removed) values(page_name,true);
 elsif task='acl' then
 if target='' then delete from wiki_private.page_acl where title=page_name;
 else
 allowed:=regexp_split_to_array(target,'\s*,\s*');
 if cardinality(allowed)>40 or exists(select from unnest(allowed) x where not exists(select from wiki_private.editors where alias=x)) then raise exception 'BAD_ALIAS';end if;
 insert into wiki_private.page_acl values(page_name,allowed) on conflict(title) do update set editors=excluded.editors;
 end if;
 elsif task='move' then
 if target='' or exists(select from public.wiki_revisions where title=target) then raise exception 'NAME_TAKEN';end if;
 insert into public.wiki_revisions(title,revision,source,summary) values(target,1,E'---\ntitle: '||target||substr(old.source,length(E'---\ntitle: '||page_name)+1),'이동 · '||page_name);
 insert into public.page_state(title,destination) values(page_name,target);
 update public.page_state set destination=target where destination=page_name;
 update wiki_private.page_acl set title=target where title=page_name;
 update public.wiki_locks set title=target where title=page_name;
 else raise exception 'BAD_ACTION';end if;
 insert into wiki_private.audit(actor,action,target) values(auth.uid(),task,page_name);
 return 'true';
end $$;
create function public.member_settings(task text, data jsonb default null, expected int default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare me text:=wiki_private.portal_actor(); rev int;
begin
 if task='profile' then
 insert into public.public_profiles values(me,btrim(data->>'nickname'),data->>'bio',data->>'picture') on conflict(alias) do update set nickname=excluded.nickname,bio=excluded.bio,picture=excluded.picture;
 return 'true';
 elsif task='read' then return coalesce((select jsonb_build_object('data',payload,'version',version) from wiki_private.preferences where owner=auth.uid()),'{"version":0}');
 elsif task='save' and jsonb_typeof(data)='object' and octet_length(data::text)<=500000 then
 select coalesce((select version from wiki_private.preferences where owner=auth.uid()),0) into rev;
 if rev is distinct from expected then raise exception 'CONFLICT';end if;
 insert into wiki_private.preferences values(auth.uid(),data,rev+1) on conflict(owner) do update set payload=excluded.payload,version=excluded.version;
 return to_jsonb(rev+1);
 end if;
 raise exception 'BAD_REQUEST';
end $$;
revoke all on function public.page_manage(text,text,text,int),public.member_settings(text,jsonb,int) from public,anon;
grant execute on function public.page_manage(text,text,text,int),public.member_settings(text,jsonb,int) to authenticated;
create function public.portal_find(section_name text, phrase text, start_at int)
returns table(id uuid, heading text, excerpt text, byline text, room boolean)
language sql stable security invoker set search_path='' as $$
 select x.id,x.heading,left(x.body,1500),x.byline,x.room from (
 select e.id,e.title heading,e.body,e.author byline,false room,e.created_at from public.portal_entries e where e.kind=section_name
 union all select w.id,w.subject,w.body,w.author,false,w.created_at from public.wiki_posts w where w.category=section_name and w.parent is null
 union all select c.id,c.title,c.description,c.creator,true,c.created_at from public.community_spaces c where c.kind=section_name
 ) x where section_name in ('blog','cafe','qa','shop','news','clip') and length(phrase)<=200 and
 (strpos(lower(x.heading),lower(phrase))>0 or strpos(lower(x.body),lower(phrase))>0)
 order by x.room desc,x.created_at desc,x.id limit 11 offset greatest(start_at,0)
$$;
revoke all on function public.portal_find(text,text,int) from public;
grant execute on function public.portal_find(text,text,int) to anon,authenticated;
create table public.accepted_replies (
 question uuid primary key references public.portal_entries on delete cascade,
 reply uuid unique not null references public.portal_letters on delete cascade);
alter table public.accepted_replies enable row level security;
revoke all on public.accepted_replies from public,anon,authenticated;
grant select on public.accepted_replies to anon,authenticated;
create policy accepted_read on public.accepted_replies for select using(true);
create function public.accept_reply(question_id uuid, reply_id uuid) returns void
language plpgsql security definer set search_path='' as $$
declare me text:=wiki_private.portal_actor();
begin
 if not exists(select from public.portal_entries where id=question_id and author=me and kind='qa') then raise exception 'NOT_OWNER';end if;
 if reply_id is null then delete from public.accepted_replies where question=question_id;return;end if;
 if not exists(select from public.portal_letters where id=reply_id and entry=question_id and channel='comment' and sender<>me) then raise exception 'INVALID_REPLY';end if;
 insert into public.accepted_replies values(question_id,reply_id) on conflict(question) do update set reply=excluded.reply;
end $$;
revoke all on function public.accept_reply(uuid,uuid) from public,anon;
grant execute on function public.accept_reply(uuid,uuid) to authenticated;
