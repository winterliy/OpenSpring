-- MAIN review only. Apply atomically. Existing rooms stay open.
alter table public.community_spaces
  add column approval boolean not null default false,
  add column skin text not null default 'plain' check (skin in ('plain','forest','ocean','plum'));
alter table public.space_members add column steward boolean not null default false;

create table wiki_private.space_requests (
  room uuid references public.community_spaces(id) on delete cascade,
  applicant uuid references auth.users(id) on delete cascade,
  primary key(room,applicant)
);
revoke all on wiki_private.space_requests from public,anon,authenticated;

-- Existing memberships policy permits self insert. Restrict the client path;
-- only the checked approval function can insert on behalf of another user.
-- Share the room lock with concurrent joins. An approval toggle must finish
-- before a waiting insertion evaluates its policy.
create function wiki_private.open_space_join(room_id uuid) returns boolean
language sql volatile security definer set search_path='' as $$
 select not s.approval from public.community_spaces s where s.id=room_id for share
$$;
revoke all on function wiki_private.open_space_join(uuid) from public,anon;
grant execute on function wiki_private.open_space_join(uuid) to authenticated;
create policy space_open_join on public.space_members as restrictive for insert to authenticated
with check (wiki_private.open_space_join(space_id));

-- Older direct joins may predate the first edit. Assign public aliases only to
-- those members, never expose auth.users identifiers in the roster.
insert into wiki_private.editors(user_id)
select distinct member from public.space_members on conflict (user_id) do nothing;
create function wiki_private.guard_space_member() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if not wiki_private.native_account(new.member)
    or (new.member=auth.uid() and exists(select from wiki_private.admins where user_id=new.member) and not wiki_private.is_admin())
 then raise exception 'NOT_AUTHORIZED' using errcode='42501';end if;
 insert into wiki_private.editors(user_id) values(new.member) on conflict (user_id) do nothing;
 perform 1 from wiki_private.editors where user_id=new.member and not blocked for share;
 if not found then raise exception 'BLOCKED' using errcode='42501';end if;
 return new;
end $$;
revoke all on function wiki_private.guard_space_member() from public,anon,authenticated;
create trigger space_member_guard before insert on public.space_members
 for each row execute function wiki_private.guard_space_member();

alter table public.wiki_posts add column publish_at timestamptz;
create policy visible_after_release on public.wiki_posts as restrictive for select to anon,authenticated
using (publish_at is null or publish_at<=now());

create function wiki_private.guard_release() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.parent is not null and exists(select from public.wiki_posts where id=new.parent and publish_at>now()) then
   raise exception 'CLOSED' using errcode='42501';
 end if;
 return new;
end $$;
revoke all on function wiki_private.guard_release() from public,anon,authenticated;
create trigger guard_release before insert on public.wiki_posts for each row execute function wiki_private.guard_release();

create index space_topics_order on public.wiki_posts
  (space_id, (coalesce(publish_at,created_at)) desc, id desc) where parent is null;
create index space_pending_order on public.wiki_posts
  (space_id, publish_at, id) where publish_at is not null;
create view public.space_topics with (security_invoker=true) as
select id,author,subject,closed,space_id,category,parent,coalesce(publish_at,created_at) created_at
from public.wiki_posts where parent is null and category in ('cafe','blog');
grant select on public.space_topics to anon,authenticated;

create view public.space_feed_preview with (security_invoker=true) as
select id,space_id,category,author,subject,left(body,200) body,coalesce(publish_at,created_at) created_at
from public.wiki_posts where parent is null and category in ('cafe','blog');
grant select on public.space_feed_preview to anon,authenticated;

create function public.space_action(room_id uuid, op text, arg text default '', heading text default '', content text default '')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  page_start integer:=0;
  actor uuid:=auth.uid(); who text; s public.community_spaces%rowtype;
  own boolean; staff boolean; joined boolean; target uuid; release_time timestamptz;
begin
 if actor is null or not wiki_private.native_account(actor) or
    (exists(select from wiki_private.admins where user_id=actor) and not wiki_private.is_admin()) then
   raise exception 'LOGIN_REQUIRED' using errcode='42501';
 end if;
 if op in ('roster','queue') then
   if coalesce(arg,'') !~ '^[0-9]{0,9}$' then raise exception 'INVALID_OFFSET';end if;
   page_start:=coalesce(nullif(arg,'')::integer,0);
 end if;
 if op='apply' then insert into wiki_private.editors(user_id) values(actor) on conflict do nothing; end if;
 select alias into who from wiki_private.editors where user_id=actor and not blocked;
 if who is null and op not in ('state','follow') then raise exception 'NOT_AUTHORIZED' using errcode='42501'; end if;
 if op in ('state','roster','queue') then
   select * into strict s from public.community_spaces where id=room_id;
 else
   select * into strict s from public.community_spaces where id=room_id for update;
 end if;
 own:=coalesce(s.creator=who,false);
 if op in ('accept','reject') then
   select steward into staff from public.space_members where space_id=s.id and member=actor for share;
 else
   select steward into staff from public.space_members where space_id=s.id and member=actor;
 end if;
 joined:=found;
 staff:=coalesce(staff,false);
 if op='follow' and s.kind='blog' and not own then
   if exists(select from wiki_private.editors where user_id=actor and blocked) then raise exception 'BLOCKED' using errcode='42501';end if;
   insert into public.space_members(space_id,member) values(s.id,actor) on conflict do nothing;
   joined:=true;
   op:='state';
 end if;
 if op='state' then
   return jsonb_build_object('owner',own,'member',joined,'staff',staff,
     'pending',exists(select from wiki_private.space_requests where room=s.id and applicant=actor),
     'reciprocal',s.kind='blog' and joined and exists(
       select from public.community_spaces b join public.space_members m on m.space_id=b.id
       join wiki_private.editors e on e.user_id=m.member
       where b.kind='blog' and b.creator=who and e.alias=s.creator));
 end if;
 if s.kind='blog' and own then
   if op='skin' then
     update public.community_spaces set skin=arg where id=s.id;
   elsif op='schedule' then
     release_time:=arg::timestamptz;
     if release_time is null or release_time<=clock_timestamp() or release_time>now()+interval '1 year' then raise exception 'INVALID_TIME'; end if;
     -- Normal post_guard and space_post still run. No direct publish_at write grant.
     insert into public.wiki_posts(category,space_id,subject,body,publish_at)
       values ('blog',s.id,heading,content,release_time);
   elsif op='cancel' then
     delete from public.wiki_posts where id=arg::uuid and space_id=s.id and author=who and publish_at>clock_timestamp() and parent is null;
     if not found then raise exception 'ALREADY_PUBLISHED'; end if;
   elsif op='queue' then
     return (select coalesce(jsonb_agg(x order by x.publish_at,x.id),'[]'::jsonb) from
       (select id,subject,publish_at from public.wiki_posts where space_id=s.id and author=who and publish_at>now() order by publish_at,id limit 51 offset page_start) x);
   else raise exception 'NOT_AUTHORIZED' using errcode='42501'; end if;
 elsif s.kind='cafe' then
   if op='apply' and s.approval and not joined and not own then
     insert into wiki_private.space_requests values(s.id,actor) on conflict do nothing;
   elsif op='withdraw' then
     delete from wiki_private.space_requests where room=s.id and applicant=actor;
     if not found then raise exception 'STALE_REQUEST';end if;
   elsif op='approval' and own then
     update public.community_spaces set approval=arg::boolean where id=s.id;
     if not arg::boolean then delete from wiki_private.space_requests where room=s.id;end if;
   elsif op='roster' and (own or staff) then
     return (select coalesce(jsonb_agg(x order by (x.grade='pending') desc,x.grade,x.alias),'[]'::jsonb) from (
       select * from (select e.alias,'pending' grade from wiki_private.space_requests r join wiki_private.editors e on r.applicant=e.user_id where r.room=s.id
       union all select e.alias,case when m.steward then 'staff' else 'member' end
       from public.space_members m join wiki_private.editors e on m.member=e.user_id where m.space_id=s.id and own
       ) roster order by (grade='pending') desc,grade,alias limit 51 offset page_start) x);
   elsif (own or staff) and op in ('accept','reject') then
     select user_id into strict target from wiki_private.editors where alias=arg;
     delete from wiki_private.space_requests where room=s.id and applicant=target;
     if not found then raise exception 'STALE_REQUEST';end if;
     if op='accept' then insert into public.space_members(space_id,member) values(s.id,target);end if;
   elsif own and op in ('promote','demote') then
     update public.space_members set steward=(op='promote') where space_id=s.id and member=(select user_id from wiki_private.editors where alias=arg and (op='demote' or (not blocked and wiki_private.native_account(user_id))));
     if not found then raise exception 'NOT_MEMBER';end if;
   else raise exception 'NOT_AUTHORIZED' using errcode='42501';end if;
 else raise exception 'NOT_AUTHORIZED' using errcode='42501';end if;
 return 'true'::jsonb;
end $$;
revoke all on function public.space_action(uuid,text,text,text,text) from public,anon;
grant execute on function public.space_action(uuid,text,text,text,text) to authenticated;
