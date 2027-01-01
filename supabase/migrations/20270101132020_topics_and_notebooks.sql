create table wiki_private.topic_hits (
 actor uuid references auth.users on delete cascade, topic text, seen timestamptz not null default now(), primary key(actor,topic)
);
create index topic_time on wiki_private.topic_hits(seen);
create table wiki_private.notebooks (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users on delete cascade,
 guest text, label text not null, body text not null, rev integer not null default 1, changed timestamptz not null default now()
);
alter table wiki_private.topic_hits enable row level security;
alter table wiki_private.notebooks enable row level security;
create index notebook_owner on wiki_private.notebooks(owner_id);
create index notebook_guest on wiki_private.notebooks(guest);
create function public.topic_vote(topic_name text) returns void language plpgsql security definer set search_path='' as $$
begin
 perform wiki_private.portal_actor();
 delete from wiki_private.topic_hits where seen < now()-interval '1 hour';
 if topic_name is null then delete from wiki_private.topic_hits where actor=auth.uid();return;end if;
 if exists(select from public.wiki_current where title=topic_name) and
 (select count(*) from wiki_private.topic_hits where actor=auth.uid())<20 then
 insert into wiki_private.topic_hits(actor,topic) values(auth.uid(),topic_name) on conflict do nothing;
 end if;
end $$;
create function public.hot_topics() returns table(topic text) language sql stable security definer set search_path='' as $$
 select h.topic from wiki_private.topic_hits h join public.wiki_current w on w.title=h.topic
 where h.seen>now()-interval '1 hour' group by h.topic having count(distinct h.actor)>=3 order by count(distinct h.actor) desc,max(h.seen) desc limit 10
$$;
create function public.notebook(action text, book uuid default null, version integer default null, content text default null, heading text default null, collaborator text default null)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare me text:=wiki_private.portal_actor(); uid uuid:=auth.uid(); entry wiki_private.notebooks;
begin
 if action='list' then
 return coalesce((select jsonb_agg(jsonb_build_object('id',id,'label',label,'guest',guest,'mine',owner_id=uid,'rev',rev) order by changed desc) from wiki_private.notebooks where owner_id=uid or guest=me),'[]');
 end if;
 if action in ('create','save') and (content is null or octet_length(content)>200000) then raise exception 'SIZE'; end if;
 if action='create' then
 if heading is null or length(heading) not between 1 and 150 or (select count(*) from wiki_private.notebooks where owner_id=uid)>=30 then raise exception 'LIMIT';end if;
 if collaborator is not null and not exists(select from wiki_private.editors where alias=collaborator and not blocked and user_id<>uid) then raise exception 'BAD_ALIAS';end if;
 insert into wiki_private.notebooks(owner_id,guest,label,body) values(uid,collaborator,heading,content) returning * into entry;
 elsif action='read' then select * into entry from wiki_private.notebooks where id=book and (owner_id=uid or guest=me);
 elsif action='save' then update wiki_private.notebooks set rev=rev+1,changed=now(),body=content where id=book and rev=version and (owner_id=uid or guest=me) returning * into entry;
 elsif action='delete' then delete from wiki_private.notebooks where id=book and owner_id=uid and rev=version returning * into entry;
 elsif action='revoke' then update wiki_private.notebooks set guest=null,rev=rev+1 where id=book and owner_id=uid and rev=version returning * into entry;
 end if;
 if entry.id is null then raise exception 'CONFLICT';end if;
 return to_jsonb(entry)-'owner_id';
end $$;
revoke all on function public.topic_vote(text),public.hot_topics(),public.notebook(text,uuid,integer,text,text,text) from public,anon,authenticated;
grant execute on function public.hot_topics() to anon,authenticated;
grant execute on function public.topic_vote(text),public.notebook(text,uuid,integer,text,text,text) to authenticated;
