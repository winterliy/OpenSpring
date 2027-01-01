create table public.community_spaces(
 id uuid primary key default gen_random_uuid(),
 kind text not null check(kind in ('cafe','blog')),
 title text not null check(length(btrim(title)) between 2 and 60),
 description text not null default '' check(length(description)<=300),
 creator text not null,
 created_at timestamptz not null default now(),
 unique(kind,title)
);
create unique index one_blog_per_author on public.community_spaces(creator) where kind='blog';
create index spaces_author on public.community_spaces(creator);
create table public.space_members(
 member uuid not null default auth.uid() references auth.users(id) on delete cascade,
 space_id uuid not null references public.community_spaces(id) on delete cascade,
 primary key(member,space_id)
);
create index space_members_space on public.space_members(space_id);
alter table public.community_spaces enable row level security;
alter table public.space_members enable row level security;
revoke all on public.community_spaces,public.space_members from public,anon,authenticated;
grant select on public.community_spaces to anon,authenticated;
grant insert(kind,title,description) on public.community_spaces to authenticated;
grant select,delete on public.space_members to authenticated;
grant insert(space_id) on public.space_members to authenticated;
create policy public_spaces on public.community_spaces for select to anon,authenticated using(true);
create policy start_space on public.community_spaces for insert to authenticated with check((select auth.uid()) is not null);
create policy memberships on public.space_members for all to authenticated using(member=(select auth.uid())) with check(member=(select auth.uid()));
alter table public.wiki_posts add column space_id uuid references public.community_spaces(id);
alter table public.wiki_posts drop constraint wiki_posts_category_check;
alter table public.wiki_posts add constraint wiki_posts_category_check check((category in ('talk','help','requests') and space_id is null) or (category in ('blog','cafe') and space_id is not null));
grant insert(space_id) on public.wiki_posts to authenticated;
create index space_feed on public.wiki_posts(space_id,created_at desc);

create function wiki_private.space_check() returns trigger language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); ed wiki_private.editors%rowtype; room public.community_spaces%rowtype;
begin
 if actor is null or not wiki_private.native_account(actor) then raise exception 'NATIVE_REQUIRED' using errcode='42501'; end if;
 insert into wiki_private.editors(user_id) values(actor) on conflict do nothing;
 select * into ed from wiki_private.editors where user_id=actor for update;
 if ed.blocked or (exists(select from wiki_private.admins where user_id=actor) and not wiki_private.is_admin()) then raise exception 'BLOCKED' using errcode='42501';end if;
 if tg_table_name='community_spaces' then
  if (select count(*) from public.community_spaces where creator=ed.alias and kind=new.kind)>=5 then raise exception 'SPACE_LIMIT';end if;
  new.creator:=ed.alias;
  return new;
 end if;
 if new.parent is not null then select space_id into new.space_id from public.wiki_posts where id=new.parent;end if;
 if new.space_id is null then return new;end if;
 select * into room from public.community_spaces where id=new.space_id;
 if not found then raise exception 'NO_SPACE';end if;
 new.category:=room.kind;
 if room.creator<>ed.alias then
   if room.kind='blog' and new.parent is null then raise exception 'OWNER_ONLY' using errcode='42501';end if;
   if room.kind='cafe' and not exists(select from public.space_members where space_id=room.id and member=actor) then raise exception 'JOIN_FIRST' using errcode='42501';end if;
 end if;
 return new;
end $$;
create trigger create_space before insert on public.community_spaces for each row execute function wiki_private.space_check();
create trigger space_post before insert on public.wiki_posts for each row execute function wiki_private.space_check();
create function wiki_private.member_alias() returns text language sql stable security definer set search_path='' as $$
 select alias from wiki_private.editors where auth.uid() is not null and user_id=auth.uid()
$$;
create function public.member_alias() returns text language sql stable security invoker set search_path='' as $$select wiki_private.member_alias()$$;
revoke all on function wiki_private.space_check(),wiki_private.member_alias(),public.member_alias() from public,anon,authenticated;
grant execute on function wiki_private.member_alias(),public.member_alias() to authenticated;
