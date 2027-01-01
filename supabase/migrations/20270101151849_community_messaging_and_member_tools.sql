set local lock_timeout='2s';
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
alter table wiki_private.space_requests enable row level security;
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
-- MAIN review only. No direct table access. Use immutable UID membership, not display names.
-- One-time invitations. A departed member cannot reactivate an old membership.
create table wiki_private.q_rooms (
  room uuid primary key default gen_random_uuid(),
  title text not null check(length(btrim(title)) between 1 and 60),
  creator text not null,
  created_at timestamptz not null default clock_timestamp()
);
create index q_creator_time on wiki_private.q_rooms(creator,created_at desc);
alter table wiki_private.q_rooms enable row level security;
revoke all on wiki_private.q_rooms from public,anon,authenticated;
create table wiki_private.q_participants (
  room uuid not null references wiki_private.q_rooms(room) on delete cascade,
  member uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz,
  left_at timestamptz,
  primary key(room,member)
);
create index q_active on wiki_private.q_participants(member,room) where left_at is null;
create table wiki_private.q_messages (
  id bigint generated always as identity primary key,
  room uuid not null references wiki_private.q_rooms(room) on delete cascade,
  sender text not null,
  body text not null check (length(btrim(body)) between 1 and 6000),
  sent_at timestamptz not null default clock_timestamp()
);
create index q_room_feed on wiki_private.q_messages(room,id desc);
create index q_sender_time on wiki_private.q_messages(sender,sent_at desc);
alter table wiki_private.q_participants enable row level security;
alter table wiki_private.q_messages enable row level security;
revoke all on wiki_private.q_participants,wiki_private.q_messages from public,anon,authenticated;

create function public.q_conversation(target uuid,action text,content text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  caller uuid:=auth.uid();
  actor text;
  joined timestamptz;
  result jsonb;
  payload jsonb;
  new_room uuid;
  invite_count int;
  inserted int;
begin
  if caller is null then raise exception 'LOGIN_REQUIRED' using errcode='42501'; end if;
  if action='leave' then
    update wiki_private.q_participants set left_at=clock_timestamp()
    where room=target and member=caller and left_at is null;
    return '[]'::jsonb;
  end if;
  actor:=wiki_private.portal_actor();
  if action='list' then
    select coalesce(jsonb_agg(jsonb_build_object(
        'room',r.room,'title',r.title,'creator',r.creator,'invited',p.joined_at is null
      ) order by r.created_at desc),'[]'::jsonb) into result
    from wiki_private.q_participants p join wiki_private.q_rooms r using(room)
    where p.member=caller and p.left_at is null;
    return result;
  elsif action='create' then
    if content is null or octet_length(content)>4096 then raise exception 'INVALID_ROOM'; end if;
    payload:=content::jsonb;
    if jsonb_typeof(payload->'title') is distinct from 'string'
       or jsonb_typeof(payload->'aliases') is distinct from 'array' then
      raise exception 'INVALID_ROOM';
    end if;
    invite_count:=jsonb_array_length(payload->'aliases');
    if invite_count not between 1 and 19 then raise exception 'INVALID_INVITES'; end if;
    if (select count(*) from wiki_private.q_rooms where creator=actor
        and created_at>now()-interval '1 hour')>=10 then raise exception 'SLOW_DOWN'; end if;
    insert into wiki_private.q_rooms(title,creator) values(btrim(payload->>'title'),actor)
      returning room into new_room;
    insert into wiki_private.q_participants(room,member,joined_at)
      values(new_room,caller,clock_timestamp());
    insert into wiki_private.q_participants(room,member)
      select new_room,e.user_id from wiki_private.editors e
      where e.user_id<>caller and not e.blocked
        and e.alias in (select btrim(value) from jsonb_array_elements_text(payload->'aliases'));
    get diagnostics inserted=row_count;
    if inserted<>invite_count then raise exception 'INVALID_INVITES'; end if;
    return jsonb_build_object('room',new_room);
  elsif action='accept' then
    update wiki_private.q_participants set joined_at=clock_timestamp()
      where room=target and member=caller and joined_at is null and left_at is null;
    if not found then raise exception 'NO_INVITE' using errcode='42501'; end if;
    return '[]'::jsonb;
  end if;
  select joined_at into joined from wiki_private.q_participants
    where room=target and member=caller and left_at is null and joined_at is not null for share;
  if not found then raise exception 'NOT_A_MEMBER' using errcode='42501'; end if;
  if action='post' then
    if (select count(*) from wiki_private.q_messages
        where sender=actor and sent_at>clock_timestamp()-interval '10 seconds')>=12 then
      raise exception 'SLOW_DOWN';
    end if;
    insert into wiki_private.q_messages(room,sender,body) values(target,actor,content);
    return '[]'::jsonb;
  elsif action='read' then
    select coalesce(jsonb_agg(to_jsonb(m) order by m.id),'[]'::jsonb) into result
    from (select id,sender,body,sent_at from wiki_private.q_messages
          where room=target and sent_at>=joined order by id desc limit 100) m;
    return result;
  end if;
  raise exception 'BAD_ACTION';
end $$;
revoke all on function public.q_conversation(uuid,text,text) from public,anon,authenticated;
grant execute on function public.q_conversation(uuid,text,text) to authenticated;
-- MAIN review draft. No direct client table access.
create table wiki_private.reports (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 assignee uuid references auth.users(id) on delete set null,
 target text not null check (length(target) between 1 and 200),
 phase text not null check (phase in ('open','resolved','appealed','final')),
 history jsonb not null,
 updated_at timestamptz not null default now()
);
create index on wiki_private.reports (owner_id,updated_at desc,id desc);
create index on wiki_private.reports (updated_at desc,id desc);
alter table wiki_private.reports enable row level security;
revoke all on wiki_private.reports from public, anon, authenticated;

create function wiki_private.report_operation(op text, ticket uuid, subject text, reason text, expected text, prior timestamptz)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 me uuid:=auth.uid();
 staff boolean:=coalesce(wiki_private.is_admin(),false);
 r wiki_private.reports;
 next_phase text;
 stamp timestamptz:=clock_timestamp();
 entry jsonb;
begin
 if me is null or not coalesce(wiki_private.native_account(me),false)
 or (not staff and exists(select 1 from wiki_private.admins where user_id=me)) then
   raise insufficient_privilege;
 end if;
 if op in ('mine','queue') then
   if op='queue' and not staff then raise insufficient_privilege; end if;
   return (select coalesce(jsonb_agg(t order by t.updated_at desc,t.id desc),'[]'::jsonb)
     from (select id,target,phase,updated_at from wiki_private.reports
       where (op='queue' or owner_id=me) and (prior is null or updated_at<prior or (updated_at=prior and id<ticket))
       order by updated_at desc,id desc limit 21) t);
 end if;
 if op in ('claim','release') then
   if not staff then raise insufficient_privilege; end if;
   select * into strict r from wiki_private.reports where id=ticket for update;
   if r.owner_id=me then raise insufficient_privilege; end if;
   if r.phase not in ('open','appealed') or expected is distinct from r.phase then raise exception 'STALE'; end if;
   if (op='release' and r.assignee is distinct from me)
    or (op='claim' and r.assignee is not null and exists(select from wiki_private.admins where user_id=r.assignee))
    then raise exception 'STALE'; end if;
   update wiki_private.reports set assignee=case when op='claim' then me end,updated_at=clock_timestamp()
     where id=ticket;
   insert into wiki_private.audit(actor,action,target) values(me,'report_'||op,ticket::text);
 end if;
 if op in ('read','claim','release') then
   select * into strict r from wiki_private.reports where id=ticket and (staff or owner_id=me);
   return (to_jsonb(r)-'owner_id'-'assignee') || case when staff then jsonb_build_object('assignment',
     case when r.owner_id=me then 'self'
          when r.assignee=me then 'mine'
          when exists(select from wiki_private.admins where user_id=r.assignee) then 'other'
          else 'free' end) else '{}'::jsonb end;
 end if;
 if coalesce(length(btrim(reason)),0) not between 1 and 1000 then raise exception 'INVALID_REASON'; end if;
 if op='submit' then
   perform pg_advisory_xact_lock(hashtext(me::text));
   if exists(select from wiki_private.reports where owner_id=me and updated_at>now()-interval '30 seconds') then
     raise exception 'SLOW_DOWN';
   end if;
   next_phase:='open';
 elsif op in ('resolve','appeal') then
   select * into strict r from wiki_private.reports where id=ticket and (staff or owner_id=me) for update;
   if expected is distinct from r.phase then raise exception 'STALE'; end if;
   if op='resolve' and staff and me<>r.owner_id and r.phase in ('open','appealed') then
     if r.assignee is not null and r.assignee<>me and exists(select from wiki_private.admins where user_id=r.assignee)
       then raise exception 'STALE'; end if;
     next_phase:=case when r.phase='open' then 'resolved' else 'final' end;
   elsif op='appeal' and r.owner_id=me and r.phase='resolved' then
     next_phase:='appealed';
   else raise insufficient_privilege; end if;
 else raise exception 'UNKNOWN_OPERATION'; end if;
 entry:=jsonb_build_array(jsonb_build_object('phase',next_phase,'note',btrim(reason),'time',stamp));
 if op='submit' then
   insert into wiki_private.reports(owner_id,target,phase,history,updated_at)
    values(me,btrim(subject),next_phase,entry,stamp) returning * into r;
 else
   update wiki_private.reports set assignee=case when op='resolve' then me end,phase=next_phase,history=history||entry,updated_at=stamp
    where id=ticket returning * into r;
 end if;
 if op='resolve' then
   insert into wiki_private.audit(actor,action,target) values(me,'report_'||next_phase,r.id::text);
 end if;
 return to_jsonb(r)-'owner_id'-'assignee';
end $$;
create function public.wiki_reports(op text, ticket uuid default null, subject text default null,
 reason text default null, expected text default null, prior timestamptz default null)
returns jsonb language sql security invoker set search_path='' as $$
 select wiki_private.report_operation(op,ticket,subject,reason,expected,prior)
$$;
revoke all on function public.wiki_reports, wiki_private.report_operation from public,anon;
grant execute on function public.wiki_reports, wiki_private.report_operation to authenticated;

-- MAIN review only. Only recipient-owned flags, never exposed to the sender.
create table wiki_private.q_flags(
 owner uuid not null references auth.users(id) on delete cascade,
 letter uuid not null references public.portal_letters(id) on delete cascade,
 seen boolean not null default false,
 archived boolean not null default false,
 primary key(owner,letter)
);
alter table wiki_private.q_flags enable row level security;
revoke all on wiki_private.q_flags from public,anon,authenticated;
create function public.q_mailbox(expected_owner uuid,kind text,folder boolean default false,
 target uuid default null,attribute text default null,enabled boolean default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor text; result jsonb;
begin
 if auth.uid() is null or expected_owner is distinct from auth.uid() or kind is null or kind not in ('mail','note') then
   raise exception 'ACCESS_DENIED' using errcode='42501';
 end if;
 actor:=wiki_private.portal_actor();
 if target is not null then
   if attribute is null or attribute not in ('read','archived') or enabled is null or not exists(
     select 1 from public.portal_letters l where l.id=target and l.recipient=actor and l.channel=kind
   ) then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
   insert into wiki_private.q_flags as f(owner,letter,seen,archived)
   values(expected_owner,target,attribute='read' and enabled,attribute='archived' and enabled)
   on conflict(owner,letter) do update set
    seen=case when attribute='read' then enabled else f.seen end,
    archived=case when attribute='archived' then enabled else f.archived end;
   return '[]'::jsonb;
 end if;
 select coalesce(jsonb_agg(to_jsonb(m) order by m.created_at desc,m.id desc),'[]'::jsonb) into result from (
  select l.id,l.sender,l.recipient,l.subject,l.body,l.created_at,coalesce(f.seen,false) as seen
  from public.portal_letters l left join wiki_private.q_flags f on f.owner=expected_owner and f.letter=l.id
  where l.channel=kind and l.recipient=actor and coalesce(f.archived,false)=folder
  order by l.created_at desc,l.id desc limit 100
 ) m;
 return result;
end $$;
revoke all on function public.q_mailbox(uuid,text,boolean,uuid,text,boolean) from public,anon,authenticated;
grant execute on function public.q_mailbox(uuid,text,boolean,uuid,text,boolean) to authenticated;
-- MAIN review only. Run as the caller so existing personal_items RLS still applies.
create function public.q_import_contacts(expected_owner uuid, batch jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
  caller uuid := auth.uid();
  inserted jsonb;
begin
  if caller is null or caller is distinct from expected_owner then
    raise exception 'LOGIN_REQUIRED' using errcode='42501';
  end if;
  if batch is null or jsonb_typeof(batch) <> 'array' or jsonb_array_length(batch) not between 1 and 100 then
    raise exception 'INVALID_BATCH';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(batch) as b(title text,body text)
    where title is null or title !~ '^회원-[a-zA-Z0-9]{1,57}$'
       or body is null or (body<>'' and body !~ '^그룹 · [^[:cntrl:]]{1,40}$')
  ) then raise exception 'INVALID_CONTACT'; end if;

  -- Serialize only imports for this account. Recheck after acquiring the lock.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('q.contacts.'||caller::text,0));
  with candidates as (
    select distinct on (v->>'title') v->>'title' as title,v->>'body' as body
    from jsonb_array_elements(batch) with ordinality as input(v,seq)
    order by v->>'title', seq
  ), saved as (
    insert into public.personal_items(kind,title,body)
    select 'contacts',c.title,c.body from candidates c
    where not exists (select 1 from public.personal_items p
      where p.owner=caller and p.kind='contacts' and p.title=c.title)
    returning title
  )
  select coalesce(jsonb_agg(title),'[]'::jsonb) into inserted from saved;
  return inserted;
end $$;
revoke all on function public.q_import_contacts(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.q_import_contacts(uuid,jsonb) to authenticated;
-- MAIN review only. Apply after the member portal and community migrations.
-- Historical replies stay unverified. Never infer staff membership from an alias.

alter table public.wiki_posts add column support_staff boolean not null default false;
revoke insert(support_staff), update(support_staff) on public.wiki_posts from public, anon, authenticated;
create function wiki_private.stamp_support_reply()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  new.support_staff := false;
  if new.category='help' and new.parent is not null and new.space_id is null then
    new.support_staff := coalesce(wiki_private.is_admin(), false);
  end if;
  return new;
end;
$$;
revoke all on function wiki_private.stamp_support_reply() from public, anon, authenticated;
-- Alphabetical order after post_guard and space_post, which derive category.

create trigger stamp_support_reply before insert on public.wiki_posts
for each row execute function wiki_private.stamp_support_reply();

-- MAIN migration draft. One private, bounded snapshot per authenticated account.

create table public.video_preferences (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  snapshot jsonb not null check (
    jsonb_typeof(snapshot) = 'object'
    and snapshot ?& array['subscriptions','likes','playlist','schedules']
    and jsonb_typeof(snapshot->'subscriptions') = 'array'
    and jsonb_typeof(snapshot->'likes') = 'array'
    and jsonb_typeof(snapshot->'playlist') = 'array'
    and jsonb_typeof(snapshot->'schedules') = 'object'
    and octet_length(snapshot::text) <= 524288
  )
);
alter table public.video_preferences enable row level security;
revoke all on public.video_preferences from public, anon, authenticated;
grant select, insert, update, delete on public.video_preferences to authenticated;
create policy own_video_preferences on public.video_preferences
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

-- MAIN review only. Requires access to Supabase auth.sessions and wiki_private.
-- Session retention is managed by Auth. This is not a permanent audit table.

create function wiki_private.account_devices()
returns table (signed_in_at timestamptz, browser text, platform text, is_current boolean)
language sql stable security definer set search_path = '' as $$
  select s.created_at,
    case
      when s.user_agent ~* 'Edg(A|iOS)?/' then 'Edge'
      when s.user_agent ~* 'Firefox/|FxiOS/' then 'Firefox'
      when s.user_agent ~* 'SamsungBrowser/' then 'Samsung Internet'
      when s.user_agent ~* 'Chrome/|CriOS/' then 'Chrome'
      when s.user_agent ~* 'Safari/' then 'Safari'
      else '기타 브라우저'
    end,
    case
      when s.user_agent ~* 'iPhone|iPad|iPod' then 'iOS'
      when s.user_agent ~* 'Android' then 'Android'
      when s.user_agent ~* 'Windows' then 'Windows'
      when s.user_agent ~* 'Macintosh' then 'macOS'
      when s.user_agent ~* 'Linux' then 'Linux'
      else '알 수 없는 기기'
    end,
    coalesce(s.id::text = (select auth.jwt() ->> 'session_id'), false)
  from auth.sessions as s
  where s.user_id = (select auth.uid())
    and (s.not_after is null or s.not_after > now())
  order by s.created_at desc nulls last, s.id
  limit 20
$$;
create function public.account_devices()
returns table (signed_in_at timestamptz, browser text, platform text, is_current boolean)
language sql stable security invoker set search_path = '' as $$
  select * from wiki_private.account_devices()
$$;
revoke all on function wiki_private.account_devices(), public.account_devices() from public, anon, authenticated;
grant execute on function wiki_private.account_devices(), public.account_devices() to authenticated;

-- Draft for MAIN. Requires wiki_media migration. No object listing or mutation.

create function public.wiki_media_usage()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'objects', count(*),
    'usedBytes', case when count(*) = count(bytes) then coalesce(sum(bytes),0) end,
    'remainingUploads', greatest(0, 10 - count(*) filter (where created_at > now() - interval '1 day')),
    'canUpload', coalesce(wiki_private.can_upload(),false)
  )
  from (
    select created_at,
      case when metadata->>'size' ~ '^[0-9]{1,16}$' then (metadata->>'size')::bigint end as bytes
    from storage.objects
    where bucket_id = 'wiki-media' and owner_id = (select auth.uid())::text
  ) as owned
  having (select auth.uid()) is not null
$$;
revoke all on function public.wiki_media_usage() from public, anon, authenticated;
grant execute on function public.wiki_media_usage() to authenticated;
