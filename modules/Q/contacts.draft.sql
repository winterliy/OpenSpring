-- MAIN review only. Run as the caller so existing personal_items RLS still applies.
create or replace function public.q_import_contacts(expected_owner uuid, batch jsonb)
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
