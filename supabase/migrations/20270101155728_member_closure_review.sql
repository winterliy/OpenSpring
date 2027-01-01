-- A request token cannot be reused after cancellation or after a legacy request.
alter table wiki_private.closure_requests
 add column ticket uuid unique,
 add column reviewed_by uuid,
 add column reviewed_at timestamptz;

create function wiki_private.recent_password() returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce(auth.jwt()->'amr' @> '[{"method":"password"}]'::jsonb
 and exists(select from auth.sessions s where s.user_id=auth.uid()
   and s.id::text=auth.jwt()->>'session_id'
   and s.created_at>=now()-interval '15 minutes'
   and (s.not_after is null or s.not_after>now())),false)
$$;
revoke all on function wiki_private.recent_password() from public,anon,authenticated;

create or replace function wiki_private.account_closure(operation text)
returns boolean language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();
begin
 if actor is null then raise insufficient_privilege;end if;
 if operation='request' then
   if not wiki_private.recent_password() then raise exception 'RECENT_LOGIN_REQUIRED'; end if;
   if not wiki_private.native_account(actor) or exists(select from wiki_private.admins where user_id=actor)
   then raise exception 'PROTECTED_ACCOUNT'; end if;
   insert into wiki_private.closure_requests(user_id,ticket) values(actor,gen_random_uuid())
   on conflict(user_id) do update set ticket=excluded.ticket, requested_at=now()
   where closure_requests.ticket is null;
 elsif operation='cancel' then
   delete from wiki_private.closure_requests where user_id=actor;
 elsif operation is distinct from 'status' then raise exception 'INVALID_ACTION';
 end if;
 return exists(select from wiki_private.closure_requests where user_id=actor and ticket is not null);
end $$;

create function wiki_private.handle_closure(op text, token uuid, confirmation text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r wiki_private.closure_requests; actor uuid:=auth.uid();
begin
 if actor is null or wiki_private.is_admin() is not true then raise insufficient_privilege; end if;
 if op='list' then
   return (select coalesce(jsonb_agg(t order by t.requested_at),'[]'::jsonb) from
     (select c.ticket,c.requested_at,c.reviewed_at,c.reviewed_by=actor as mine,e.alias,
       exists(select from storage.objects o where o.owner_id=c.user_id::text) as files
      from wiki_private.closure_requests c left join wiki_private.editors e on e.user_id=c.user_id
      where c.ticket is not null order by c.requested_at limit 100) t);
 end if;
 select * into r from wiki_private.closure_requests where ticket=token for update;
 if not found then raise exception 'STALE_REQUEST';end if;
 if r.user_id=actor or exists(select from wiki_private.admins where user_id=r.user_id)
 then raise exception 'PROTECTED_ACCOUNT';end if;
 if op='review' then
   update wiki_private.closure_requests set reviewed_at=clock_timestamp(),reviewed_by=actor where ticket=token;
 elsif op='finish' then
   if r.reviewed_by is distinct from actor or r.reviewed_at is null or confirmation is distinct from right(token::text,8)
     then raise exception 'CONFIRM_REQUIRED';end if;
   if not wiki_private.recent_password() then raise exception 'RECENT_LOGIN_REQUIRED';end if;
   perform 1 from auth.users where id=r.user_id for update;
   if not found then raise exception 'STALE_REQUEST';end if;
   if exists(select from storage.objects o where o.owner_id=r.user_id::text)
     then raise exception 'STORAGE_REVIEW_REQUIRED';end if;
   delete from auth.users where id=r.user_id;
   if not found then raise exception 'DELETE_FAILED';end if;
 else raise exception 'INVALID_ACTION'; end if;
 insert into wiki_private.audit(actor,action,target) values(actor,'closure_'||op,token::text);
 return 'true'::jsonb;
end $$;
create function public.review_closure(op text,token uuid default null,confirmation text default null)
returns jsonb language sql security invoker set search_path='' as $$
 select wiki_private.handle_closure(op,token,confirmation)
$$;
revoke all on function public.review_closure(text,uuid,text),wiki_private.handle_closure(text,uuid,text) from public,anon,authenticated;
grant execute on function public.review_closure(text,uuid,text),wiki_private.handle_closure(text,uuid,text) to authenticated;
