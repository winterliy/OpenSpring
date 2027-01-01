-- MAIN review only. Requires access to Supabase auth.sessions and wiki_private.
-- Session retention is managed by Auth. This is not a permanent audit table.
begin;
create or replace function wiki_private.account_devices()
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
create or replace function public.account_devices()
returns table (signed_in_at timestamptz, browser text, platform text, is_current boolean)
language sql stable security invoker set search_path = '' as $$
  select * from wiki_private.account_devices()
$$;
revoke all on function wiki_private.account_devices(), public.account_devices() from public, anon, authenticated;
grant execute on function wiki_private.account_devices(), public.account_devices() to authenticated;
commit;
