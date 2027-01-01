create trigger before_wiki_edit before insert on public.wiki_revisions
for each row execute function wiki_private.validate_edit();
grant insert(title,revision,source,summary) on public.wiki_revisions to authenticated;
create policy verified_edit on public.wiki_revisions for insert to authenticated with check ((select auth.uid()) is not null);
