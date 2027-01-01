create or replace function wiki_private.manage(op text, item text) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();
begin
 if actor is null or not wiki_private.is_admin() then raise exception 'NATIVE_ADMIN_REQUIRED' using errcode='42501';end if;
 if op='notice' then update public.wiki_policy set notice=btrim(item) where singleton;
 elsif op in ('pause','resume') then update public.wiki_policy set paused=(op='pause') where singleton;
 elsif op='lock' then
   if not exists(select from public.wiki_revisions where title=item) then raise exception 'UNKNOWN_TITLE';end if;
   insert into public.wiki_locks values(item) on conflict do nothing;
 elsif op='unlock' then delete from public.wiki_locks where title=item;
 elsif op in ('block','unblock') then
   update wiki_private.editors e set blocked=(op='block') where e.alias=item and e.user_id<>actor
   and not exists(select from wiki_private.admins a where a.user_id=e.user_id);
   if not found then raise exception 'UNKNOWN_OR_PROTECTED_EDITOR';end if;
 elsif op<>'overview' or op is null then raise exception 'UNKNOWN_OPERATION';end if;
 if op<>'overview' then
  insert into wiki_private.audit(actor,action,target) values(actor,op,left(item,300));
 end if;
 return jsonb_build_object(
 'policy',(select to_jsonb(p) from public.wiki_policy p),
 'locked',(select coalesce(jsonb_agg(title),'[]') from public.wiki_locks),
 'editors',(select coalesce(jsonb_agg(jsonb_build_object('alias',e.alias,'blocked',e.blocked) order by e.last_edit desc),'[]')
 from wiki_private.editors e where not exists(select from wiki_private.admins a where a.user_id=e.user_id)),
 'events',(select coalesce(jsonb_agg(r order by id desc),'[]') from (select id,audit.actor,action,target,created_at from wiki_private.audit order by id desc limit 50) r)
 );
end $$;
