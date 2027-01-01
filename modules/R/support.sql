-- MAIN review only. Apply after the member portal and community migrations.
-- Historical replies stay unverified. Never infer staff membership from an alias.
begin;
alter table public.wiki_posts add column if not exists support_staff boolean not null default false;
revoke insert(support_staff), update(support_staff) on public.wiki_posts from public, anon, authenticated;
create or replace function wiki_private.stamp_support_reply()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  new.support_staff := false;
  if new.category='help' and new.parent is not null and new.space_id is null then
    new.support_staff := coalesce(wiki_private.is_admin(), false);
  end if;
  return new;
end;
$$;
revoke all on function wiki_private.stamp_support_reply() from public, anon, authenticated;
-- Alphabetical order after post_guard and space_post, which derive category.
drop trigger if exists stamp_support_reply on public.wiki_posts;
create trigger stamp_support_reply before insert on public.wiki_posts
for each row execute function wiki_private.stamp_support_reply();
commit;
