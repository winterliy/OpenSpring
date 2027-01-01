set local lock_timeout='2s';
-- Draft for MAIN review only. Requires wiki_governance_and_portal_pages.
-- Merge copies into an existing target; it never changes the source.
-- Split edits the source and creates a new target, using zero-based Unicode body offsets.
-- Recheck validate_edit and verified_edit whenever the edit policy changes.

create function public.publish_pair(
  operation text, source_name text, source_revision integer, selection_start integer,
  target_name text, target_revision integer, selection_length integer
) returns void language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  src text;
  body_start integer;
  body_text text;
  dst text := '';
  next_src text;
  next_dst text;
  previous_edit timestamptz;
  a bigint := hashtextextended(source_name, 0);
  b bigint := hashtextextended(target_name, 0);
begin
  -- Match verified_edit. The two actual inserts still run apply_site_policy,
  -- before_page_state (including ACL), and before_wiki_edit (verified email).
  if actor is null then
    raise exception 'LOGIN_REQUIRED' using errcode='42501';
  end if;
  if operation is null or operation not in ('merge','split')
     or source_name is null or target_name is null or source_name=target_name
     or char_length(source_name) not between 1 and 100
     or char_length(target_name) not between 1 and 100
     or source_revision is null or source_revision<1 or target_revision is null
     or selection_start is null or selection_length is null
     or (operation='merge' and (target_revision<1 or selection_start<>0 or selection_length<>0))
     or (operation='split' and target_revision<>0)
  then raise exception 'INVALID_PAIR'; end if;

  -- Same locks as page_gate, ordered even for inverse operations.
  perform pg_advisory_xact_lock(least(a,b));
  if a<>b then perform pg_advisory_xact_lock(greatest(a,b)); end if;
  if exists(select from public.page_state s where s.title in (source_name,target_name)
            and (s.removed or s.destination is not null))
  then raise exception 'EDIT_LOCKED'; end if;
  select w.source into src from public.wiki_current w
   where w.title=source_name and w.revision=source_revision;
  if not found then raise exception 'STALE_REVISION'; end if;
  body_start := strpos(src,E'\n---\n')+5;
  body_text := substr(src,body_start);
  if body_start<=5 or body_text ~* '^#(redirect|넘겨주기)[[:space:]]' then raise exception 'INVALID_PAIR';end if;
  if operation='merge' then
    select w.source into dst from public.wiki_current w
     where w.title=target_name and w.revision=target_revision;
    if not found then raise exception 'STALE_REVISION'; end if;
    next_dst := dst || E'\n\n## ' || source_name || E'\n\n' || body_text;
  else
    if exists(select from public.wiki_revisions w where w.title=target_name)
    then raise exception 'NAME_TAKEN'; end if;
    if selection_start<0 or selection_length<=0
      or selection_length>char_length(body_text)-selection_start
    then raise exception 'INVALID_PAIR';end if;
    next_src := overlay(src placing '[['||target_name||']]' from body_start+selection_start for selection_length);
    next_dst := E'---\ntitle: '||target_name||E'\n---\n'||substr(body_text,selection_start+1,selection_length);
    if next_src=src then raise exception 'NO_CHANGE'; end if;
  end if;

  -- Direct RPC clients must not create a hidden body behind a redirect.
  if substr(next_dst, strpos(next_dst,E'\n---\n')+5) ~* '^#(redirect|넘겨주기)[[:space:]]'
  then raise exception 'INVALID_PAIR'; end if;
  if next_dst=dst then raise exception 'NO_CHANGE'; end if;

  if operation='split' then
    -- Charge a split as one user action. Preserve the locked pre-action
    -- timestamp for both validations, never a caller-provided time.
    insert into wiki_private.editors(user_id) values(actor)
      on conflict(user_id) do nothing;
    select e.last_edit into strict previous_edit from wiki_private.editors e
      where e.user_id=actor for update;
    insert into public.wiki_revisions(title,revision,source,summary)
      values(source_name,source_revision+1,next_src,'분리 → '||target_name||' r1');
    update wiki_private.editors set last_edit=previous_edit where user_id=actor;
  end if;
  -- validate_edit writes last_edit again. Failure rolls back BOTH revisions
  -- and editor state. No exception handler or trigger disabling.
  insert into public.wiki_revisions(title,revision,source,summary)
    values(target_name,target_revision+1,next_dst,
      (case when operation='split' then '분리 ← ' else '병합 ← ' end)
      ||source_name||' r'||source_revision);
end $$;
revoke all on function public.publish_pair(text,text,integer,integer,text,integer,integer)
  from public,anon,authenticated;
grant execute on function public.publish_pair(text,text,integer,integer,text,integer,integer)
  to authenticated;

-- Draft for MAIN, after wiki_governance_and_portal_pages. Group permissions
-- further restrict editing. They never override site locks, blocks or page_acl.
create sequence wiki_private.acl_group_version;
revoke all on sequence wiki_private.acl_group_version from public, anon, authenticated;
create table wiki_private.acl_groups (
  name text primary key check(length(name) between 1 and 40),
  member_ids uuid[] not null,
  titles text[] not null,
  version bigint not null default nextval('wiki_private.acl_group_version')
);
alter table wiki_private.acl_groups enable row level security;
revoke all on wiki_private.acl_groups from public, anon, authenticated;
create index acl_groups_titles on wiki_private.acl_groups using gin(titles);

-- Runs after before_page_state has taken the page lock. An empty group
-- (e.g. deleted accounts) still protects its pages until an admin changes it.
create function wiki_private.check_group_acl() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if not coalesce(wiki_private.is_admin(),false)
     and exists(select from wiki_private.acl_groups g where g.titles @> array[new.title::text])
     and not exists (
       select from wiki_private.acl_groups g
       join wiki_private.editors e on e.user_id=any(g.member_ids)
       where g.titles @> array[new.title::text] and e.user_id=auth.uid() and not e.blocked
     ) then
    raise exception 'EDIT_LOCKED' using errcode='42501';
  end if;
  return new;
end $$;
revoke all on function wiki_private.check_group_acl() from public,anon,authenticated;
create trigger enforce_group_acl before insert on public.wiki_revisions
for each row execute function wiki_private.check_group_acl();

-- page_manage moves the page by inserting a redirect. Keep the new title
-- protected in that same transaction. Trash/restore retain the original rule.
create function wiki_private.move_group_acl() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  update wiki_private.acl_groups g
    set titles=array_replace(g.titles,new.title,new.destination),
        version=nextval('wiki_private.acl_group_version')
    where g.titles @> array[new.title];
  return new;
end $$;
revoke all on function wiki_private.move_group_acl() from public,anon,authenticated;
create trigger move_group_acl after insert on public.page_state
for each row when (new.destination is not null) execute function wiki_private.move_group_acl();

create function wiki_private.manage_groups(op text, group_name text, members text[], pages text[], expected bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  group_key text:=btrim(group_name);
  selected_ids uuid[];
  selected_titles text[];
  prior wiki_private.acl_groups;
begin
  if auth.uid() is null or not coalesce(wiki_private.is_admin(),false) then
    raise insufficient_privilege;
  end if;
  if op is null or op not in ('list','save','delete') then raise exception 'BAD_ACTION'; end if;
  if op<>'list' then
    if coalesce(length(group_key),0) not between 1 and 40 or group_key~'[[:cntrl:]]' then
      raise exception 'BAD_GROUP';
    end if;
    lock table wiki_private.acl_groups in share row exclusive mode;
    select * into prior from wiki_private.acl_groups where name=group_key;
    if expected is distinct from coalesce(prior.version,0) then raise exception 'STALE'; end if;
    if op='delete' then
      if prior.name is null then raise exception 'MISSING'; end if;
      delete from wiki_private.acl_groups where name=group_key;
    else
      if coalesce(cardinality(members),0) not between 1 and 100
         or pages is null or cardinality(pages)>100 then raise exception 'BAD_SIZE'; end if;
      select array_agg(e.user_id order by e.user_id) into selected_ids
        from wiki_private.editors e where e.alias=any(members);
      if coalesce(cardinality(selected_ids),0)<>cardinality(members) then raise exception 'BAD_ALIAS'; end if;
      select array(select distinct p from unnest(pages) as u(p) order by p) into selected_titles;
      if cardinality(selected_titles)<>cardinality(pages) or exists (
        select from unnest(selected_titles) as u(p) where
          not exists(select from public.wiki_revisions r where r.title=p)
          or exists(select from public.page_state s where s.title=p and
            (s.destination is not null or (s.removed and not coalesce(p=any(prior.titles),false))))
      ) then raise exception 'UNKNOWN_TITLE'; end if;
      if prior.name is null and (select count(*) from wiki_private.acl_groups)>=100 then
        raise exception 'GROUP_LIMIT';
      end if;
      insert into wiki_private.acl_groups(name,member_ids,titles)
        values(group_key,selected_ids,selected_titles)
        on conflict(name) do update set member_ids=excluded.member_ids,
          titles=excluded.titles,version=excluded.version;
    end if;
    insert into wiki_private.audit(actor,action,target) values(auth.uid(),'group_'||op,group_key);
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
    'name',g.name,'version',g.version,'pages',g.titles,
    'members',array(select e.alias from wiki_private.editors e where e.user_id=any(g.member_ids) order by e.alias)
  ) order by g.name),'[]'::jsonb) from wiki_private.acl_groups g);
end $$;
create function public.wiki_groups(op text, group_name text default null, members text[] default null,
  pages text[] default null, expected bigint default null)
returns jsonb language sql security invoker set search_path='' as $$
  select wiki_private.manage_groups(op,group_name,members,pages,expected)
$$;
revoke all on function public.wiki_groups(text,text,text[],text[],bigint),
  wiki_private.manage_groups(text,text,text[],text[],bigint) from public,anon,authenticated;
grant execute on function public.wiki_groups(text,text,text[],text[],bigint),
  wiki_private.manage_groups(text,text,text[],text[],bigint) to authenticated;
-- Draft for MAIN after page governance. No automated sanctions or destructive edits.
create index if not exists wiki_revision_scan_idx
 on public.wiki_revisions(edited_at desc,title,revision desc);

create function public.wiki_damage(
 op text, item text default null, expected int default null, restore int default null
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 current_no int;
 prior_source text;
begin
 if auth.uid() is null or wiki_private.is_admin() is not true then
   raise exception 'ADMIN_REQUIRED' using errcode='42501';
 end if;
 if op='scan' then
   -- Bound work before touching toasted source fields. Never return source text.
   return (
     with recent as materialized (
       select w.title,w.revision,w.edited_at
       from public.wiki_revisions w
       order by w.edited_at desc,w.title,w.revision desc limit 200
     ), heads as materialized (
       select r.* from recent r
       where r.revision>1 and not exists(
         select from public.wiki_revisions n where n.title=r.title and n.revision>r.revision
       ) and not exists(
         select from public.page_state s
         where s.title=r.title and (s.removed or s.destination is not null)
       )
     ), candidates as (
       select w.title,w.revision,p.revision as previous,w.author,w.edited_at,
         case
          when octet_length(p.source)>=300 and octet_length(w.source)*4<=octet_length(p.source)
            then '문서 크기 75% 이상 감소'
          when regexp_count(w.source,'https?://',1,'i') >=
               10+regexp_count(p.source,'https?://',1,'i')
            then '외부 주소 10개 이상 증가'
         end as reason
       from heads h
       join public.wiki_revisions w on (w.title,w.revision)=(h.title,h.revision)
       join public.wiki_revisions p on p.title=h.title and p.revision=h.revision-1
     )
     select coalesce(jsonb_agg(c order by c.edited_at desc,c.title),'[]'::jsonb)
     from candidates c where c.reason is not null
   );
 end if;
 if op is distinct from 'rollback' or item is null or expected is null
    or restore is null or restore<1 or restore>=expected then
   raise exception 'INVALID_RESTORE';
 end if;
 perform pg_advisory_xact_lock(hashtextextended(item,0));
 select w.revision into current_no from public.wiki_revisions w
  where w.title=item order by w.revision desc limit 1;
 if current_no is distinct from expected then raise exception 'STALE_REVISION'; end if;
 select w.source into strict prior_source from public.wiki_revisions w
 where w.title=item and w.revision=restore;
 -- Existing triggers enforce page state, account policy, attribution and edit cooldown.
 insert into public.wiki_revisions(title,revision,source,summary)
 values(item,current_no+1,prior_source,format('훼손 검토 후 r%s에서 r%s 내용 복원',current_no,restore));
 insert into wiki_private.audit(actor,action,target)
 values(auth.uid(),'damage_restore',format('%s · r%s → r%s (r%s 복원)',item,current_no,current_no+1,restore));
 return jsonb_build_object('title',item,'revision',current_no+1);
end $$;
revoke all on function public.wiki_damage(text,text,int,int) from public,anon;
grant execute on function public.wiki_damage(text,text,int,int) to authenticated;
