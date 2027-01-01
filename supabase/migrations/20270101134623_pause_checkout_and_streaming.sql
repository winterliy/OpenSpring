-- Keep existing records intact while checkout and streaming are paused.
create policy paused_entry_links_insert on public.portal_entries as restrictive
 for insert to authenticated with check (kind not in ('live','shop','market') or resource='');
create policy paused_entry_links_update on public.portal_entries as restrictive
 for update to authenticated using (true) with check (kind not in ('live','shop','market') or resource='');
create policy paused_rtc_invites on public.portal_letters as restrictive
 for insert to authenticated with check (channel<>'signal');
