-- Draft for MAIN. No queries, tokens or IP addresses are logged here.
begin;
create table wiki_private.naver_usage (
  actor uuid primary key references auth.users(id) on delete cascade,
  usage_day date not null,
  calls integer not null check (calls between 1 and 30)
);
alter table wiki_private.naver_usage enable row level security;
revoke all on wiki_private.naver_usage from public, anon, authenticated;

create function wiki_private.take_naver_call() returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  today date := (statement_timestamp() at time zone 'Asia/Seoul')::date;
begin
  perform wiki_private.portal_actor();
  insert into wiki_private.naver_usage as u(actor, usage_day, calls)
  values (auth.uid(), today, 1)
  on conflict (actor) do update set
    usage_day = today,
    calls = case when u.usage_day < today then 1 else u.calls + 1 end
  where u.usage_day < today or (u.usage_day = today and u.calls < 30);
  return found;
end;
$$;
create function public.take_naver_call() returns boolean
language sql security invoker set search_path = '' as $$
  select wiki_private.take_naver_call()
$$;
revoke all on function wiki_private.take_naver_call(), public.take_naver_call() from public, anon, authenticated;
grant execute on function wiki_private.take_naver_call(), public.take_naver_call() to authenticated;
commit;
