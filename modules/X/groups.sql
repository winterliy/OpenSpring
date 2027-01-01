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
