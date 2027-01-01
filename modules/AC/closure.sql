-- Draft only. Operations staff review the private queue before deletion.
begin;
create table if not exists wiki_private.closure_requests (
 user_id uuid primary key references auth.users(id) on delete cascade,
 requested_at timestamptz not null default now()
);
alter table wiki_private.closure_requests enable row level security;
revoke all on wiki_private.closure_requests from public, anon, authenticated;
create or replace function wiki_private.account_closure(operation text)
returns boolean language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();
begin
 if actor is null then raise exception 'AUTH_REQUIRED'; end if;
 if operation='request' then
  insert into wiki_private.closure_requests(user_id) values(actor) on conflict do nothing;
 elsif operation='cancel' then
  delete from wiki_private.closure_requests where user_id=actor;
 elsif operation is distinct from 'status' then raise exception 'INVALID_ACTION';
 end if;
 return exists(select 1 from wiki_private.closure_requests where user_id=actor);
end;
$$;
create or replace function public.account_closure(operation text)
returns boolean language sql security invoker set search_path='' as $$
 select wiki_private.account_closure(operation)
$$;
revoke all on function wiki_private.account_closure(text),public.account_closure(text) from public, anon, authenticated;
grant execute on function wiki_private.account_closure(text),public.account_closure(text) to authenticated;
commit;
