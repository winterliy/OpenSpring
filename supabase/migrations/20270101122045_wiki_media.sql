insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('wiki-media','wiki-media',true,10485760,array['image/png','image/jpeg','image/webp','image/gif','video/webm','video/mp4','audio/mpeg','audio/ogg','audio/wav']);
create function wiki_private.can_upload() returns boolean language sql stable security definer set search_path='' as $$
select wiki_private.native_account(auth.uid())
and not exists(select from wiki_private.editors where user_id=auth.uid() and blocked)
and (not exists(select from wiki_private.admins where user_id=auth.uid()) or wiki_private.is_admin())
and (select count(*) from storage.objects where bucket_id='wiki-media' and owner_id=auth.uid()::text and created_at>now()-interval '1 day')<10
$$;
revoke all on function wiki_private.can_upload() from public,anon,authenticated;
grant execute on function wiki_private.can_upload() to authenticated;
create policy wiki_upload on storage.objects for insert to authenticated with check (
bucket_id='wiki-media' and owner_id=auth.uid()::text and name ~ '^[0-9a-f-]{36}\.(png|jpg|webp|gif|webm|mp4|mp3|ogg|wav)$' and (select wiki_private.can_upload()));
