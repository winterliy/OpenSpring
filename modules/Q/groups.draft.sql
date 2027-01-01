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
