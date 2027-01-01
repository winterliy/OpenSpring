-- Draft for MAIN. Requires wiki_media migration. No object listing or mutation.
begin;
create or replace function public.wiki_media_usage()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'objects', count(*),
    'usedBytes', case when count(*) = count(bytes) then coalesce(sum(bytes),0) end,
    'remainingUploads', greatest(0, 10 - count(*) filter (where created_at > now() - interval '1 day')),
    'canUpload', coalesce(wiki_private.can_upload(),false)
  )
  from (
    select created_at,
      case when metadata->>'size' ~ '^[0-9]{1,16}$' then (metadata->>'size')::bigint end as bytes
    from storage.objects
    where bucket_id = 'wiki-media' and owner_id = (select auth.uid())::text
  ) as owned
  having (select auth.uid()) is not null
$$;
revoke all on function public.wiki_media_usage() from public, anon, authenticated;
grant execute on function public.wiki_media_usage() to authenticated;
commit;
