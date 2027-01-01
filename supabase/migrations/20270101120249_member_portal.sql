create table public.personal_items(
 id uuid primary key default gen_random_uuid(),
 owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
 kind text not null check(kind in ('memo','calendar','keep')),
 title text not null check(length(btrim(title)) between 1 and 120),
 body text not null default '' check(length(body)<=8000),
 day date,
 created_at timestamptz not null default now(),
 check(kind<>'calendar' or day is not null)
);
create index personal_owner_kind on public.personal_items(owner,kind,created_at desc);
alter table public.personal_items enable row level security;
revoke all on public.personal_items from public,anon,authenticated;
grant select,delete on public.personal_items to authenticated;
grant insert(kind,title,body,day),update(title,body,day) on public.personal_items to authenticated;
create policy own_items on public.personal_items for all to authenticated
using(owner=(select auth.uid())) with check(owner=(select auth.uid()));

create table public.wiki_posts(
 id uuid primary key default gen_random_uuid(),
 parent uuid references public.wiki_posts(id),
 category text not null check(category in ('talk','requests','help')),
 subject text not null check(length(subject)<=150 and (parent is not null or length(btrim(subject))>0)),
 body text not null check(length(btrim(body)) between 1 and 6000),
 author text not null,
 closed boolean not null default false,
 created_at timestamptz not null default now()
);
create index wiki_posts_parent_date on public.wiki_posts(parent,created_at desc);
create index wiki_posts_author_date on public.wiki_posts(author,created_at desc);
alter table public.wiki_posts enable row level security;
revoke all on public.wiki_posts from public,anon,authenticated;
grant select on public.wiki_posts to anon,authenticated;
grant insert(category,subject,body,parent) on public.wiki_posts to authenticated;
create policy read_posts on public.wiki_posts for select to anon,authenticated using(true);
create policy write_posts on public.wiki_posts for insert to authenticated with check((select auth.uid()) is not null);

create function wiki_private.post_guard() returns trigger language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); topic public.wiki_posts%rowtype; ed wiki_private.editors%rowtype;
begin
 if actor is null or not exists(select from auth.users where id=actor and email_confirmed_at is not null and not is_anonymous and deleted_at is null and (banned_until is null or banned_until<=now())) then raise exception 'LOGIN_REQUIRED' using errcode='42501';end if;
 if exists(select from wiki_private.admins where user_id=actor) and not wiki_private.is_admin() then raise exception 'NATIVE_ONLY' using errcode='42501';end if;
 insert into wiki_private.editors(user_id) values(actor) on conflict do nothing;
 select * into ed from wiki_private.editors where user_id=actor for update;
 if ed.blocked then raise exception 'BLOCKED' using errcode='42501';end if;
 if exists(select from public.wiki_posts where author=ed.alias and created_at>now()-interval '5 seconds') then raise exception 'SLOW_DOWN';end if;
 if new.parent is not null then
   select * into topic from public.wiki_posts where id=new.parent for share;
   if not found or topic.parent is not null or topic.closed then raise exception 'CLOSED';end if;
   new.category:=topic.category;
   new.subject:='';
 end if;
 new.author:=ed.alias;
 return new;
end $$;
create trigger post_guard before insert on public.wiki_posts for each row execute function wiki_private.post_guard();
create function wiki_private.topic_state(topic uuid, done boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not wiki_private.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 update public.wiki_posts set closed=done where id=topic and parent is null;
 if not found then raise exception 'UNKNOWN_TOPIC';end if;
 insert into wiki_private.audit(actor,action,target) values(auth.uid(),case when done then 'close' else 'reopen' end,topic::text);
end $$;
create function public.topic_state(topic uuid, done boolean) returns void language sql security invoker set search_path='' as $$select wiki_private.topic_state(topic,done)$$;
revoke all on function wiki_private.post_guard(),wiki_private.topic_state(uuid,boolean),public.topic_state(uuid,boolean) from public,anon,authenticated;
grant execute on function wiki_private.topic_state(uuid,boolean),public.topic_state(uuid,boolean) to authenticated;
