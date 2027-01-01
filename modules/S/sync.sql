-- MAIN migration draft. One private, bounded snapshot per authenticated account.
begin;
create table public.video_preferences (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  snapshot jsonb not null check (
    jsonb_typeof(snapshot) = 'object'
    and snapshot ?& array['subscriptions','likes','playlist','schedules']
    and jsonb_typeof(snapshot->'subscriptions') = 'array'
    and jsonb_typeof(snapshot->'likes') = 'array'
    and jsonb_typeof(snapshot->'playlist') = 'array'
    and jsonb_typeof(snapshot->'schedules') = 'object'
    and octet_length(snapshot::text) <= 524288
  )
);
alter table public.video_preferences enable row level security;
revoke all on public.video_preferences from public, anon, authenticated;
grant select, insert, update, delete on public.video_preferences to authenticated;
create policy own_video_preferences on public.video_preferences
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
commit;
