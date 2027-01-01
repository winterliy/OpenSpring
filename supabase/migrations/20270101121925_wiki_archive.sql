create table public.wiki_archive(
 title text not null,
 snapshot text not null,
 edited_at timestamptz not null,
 source text not null,
 author text not null,
 summary text not null,
 primary key(title,snapshot)
);
alter table public.wiki_archive enable row level security;
revoke all on public.wiki_archive from public,anon,authenticated;
grant select on public.wiki_archive to anon,authenticated;
create policy archive_read on public.wiki_archive for select to anon,authenticated using(true);
