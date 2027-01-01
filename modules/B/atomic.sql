-- Draft for MAIN review only. Requires wiki_governance_and_portal_pages.
-- Merge copies into an existing target; it never changes the source.
-- Split edits the source and creates a new target, using zero-based Unicode body offsets.
-- Recheck validate_edit and verified_edit whenever the edit policy changes.
begin;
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
commit;
