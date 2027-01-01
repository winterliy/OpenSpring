create schema if not exists wiki_private;
revoke all on schema wiki_private from public, anon, authenticated;
create table public.wiki_revisions(
 title text not null check (char_length(title) between 1 and 100 and title=btrim(title) and title !~ '[[:cntrl:]<>#|]' and position('[' in title)=0 and position(']' in title)=0),
 revision integer not null check(revision>0),
 source text not null check(octet_length(source) between 1 and 150000),
 summary text not null check(char_length(btrim(summary)) between 1 and 160),
 author text not null,
 edited_at timestamptz not null default now(),
 primary key(title,revision)
);
alter table public.wiki_revisions enable row level security;
revoke all on public.wiki_revisions from public,anon,authenticated;
grant select on public.wiki_revisions to anon,authenticated;
create policy read_wiki on public.wiki_revisions for select to anon,authenticated using(true);
create view public.wiki_current with(security_invoker=true) as
 select distinct on(title) title,revision,source,summary,author,edited_at
 from public.wiki_revisions order by title,revision desc;
revoke all on public.wiki_current from public,anon,authenticated;
grant select on public.wiki_current to anon,authenticated;

create table wiki_private.editors(
 user_id uuid primary key references auth.users(id) on delete cascade,
 alias text not null unique default ('회원-'||left(gen_random_uuid()::text,8)),
 last_edit timestamptz,blocked boolean not null default false
);
alter table wiki_private.editors enable row level security;
revoke all on wiki_private.editors from public,anon,authenticated;

-- Server-controlled public author, revision order and verified membership.
create function wiki_private.validate_edit() returns trigger language plpgsql security definer set search_path='' as $$
declare
 actor uuid := auth.uid();
 prior public.wiki_revisions%rowtype;
 editor wiki_private.editors%rowtype;
begin
 if actor is null or not exists(select 1 from auth.users where id=actor and email_confirmed_at is not null and email is not null and not is_anonymous and deleted_at is null and (banned_until is null or banned_until<=now())) then
  raise exception 'EMAIL_REQUIRED' using errcode='42501';
 end if;
 if split_part(new.source,E'\n',1)<>'---' or split_part(new.source,E'\n',2)<>'title: '||new.title or position(E'\n---\n' in new.source)=0 or btrim(split_part(new.source,E'\n---\n',2),E' \t\r\n')='' or new.source ~* '<script[ >]' then
  raise exception 'INVALID_WIKI';
 end if;
 insert into wiki_private.editors(user_id) values(actor) on conflict(user_id) do nothing;
 select * into editor from wiki_private.editors where user_id=actor for update;
 if editor.blocked then raise exception 'BLOCKED' using errcode='42501';end if;
 select * into prior from public.wiki_revisions where title=new.title order by revision desc limit 1;
 if new.revision<>coalesce(prior.revision,0)+1 then raise exception 'STALE_REVISION';end if;
 if prior.source=new.source then raise exception 'NO_CHANGE';end if;
 if editor.last_edit>now()-interval '5 seconds' then raise exception 'SLOW_DOWN';end if;
 new.author:=editor.alias;
 new.edited_at:=now();
 update wiki_private.editors set last_edit=now() where user_id=actor;
 return new;
end $$;
revoke all on function wiki_private.validate_edit() from public,anon,authenticated;
-- Seed before enabling writes.
