alter table public.personal_items drop constraint personal_items_kind_check;
alter table public.personal_items add constraint personal_items_kind_check check(kind in ('memo','calendar','keep','diary','ledger','contacts','trip','shelf'));
alter table public.personal_items add column amount bigint check(amount between -999999999999 and 999999999999);
alter table public.personal_items add constraint ledger_amount check(kind<>'ledger' or (day is not null and amount is not null and amount<>0));
grant insert(amount),update(amount) on public.personal_items to authenticated;

create function wiki_private.portal_actor() returns text language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); ed wiki_private.editors%rowtype;
begin
 if actor is null or not wiki_private.native_account(actor) or (exists(select from wiki_private.admins where user_id=actor) and not wiki_private.is_admin()) then raise exception 'LOGIN_REQUIRED' using errcode='42501';end if;
 insert into wiki_private.editors(user_id) values(actor) on conflict do nothing;
 select * into ed from wiki_private.editors where user_id=actor for update;
 if ed.blocked then raise exception 'BLOCKED' using errcode='42501';end if;
 return ed.alias;
end $$;
create function public.portal_identity() returns text language sql security invoker set search_path='' as $$select wiki_private.portal_actor()$$;
revoke all on function wiki_private.portal_actor(),public.portal_identity() from public,anon,authenticated;
grant execute on function wiki_private.portal_actor(),public.portal_identity() to authenticated;

create table public.portal_entries(
 id uuid primary key default gen_random_uuid(),kind text not null check(kind in ('forms','ads','series','clip','novel','webtoon','expert','market','shop','food','education','live','qa','news')),
 title text not null check(length(btrim(title)) between 1 and 100),body text not null check(length(body)<=20000),
 resource text not null default '' check(length(resource)<=4000),
 author text not null,created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create index entry_feed on public.portal_entries(kind,created_at desc);
create index entry_owner on public.portal_entries(author,created_at desc);
create table public.portal_letters(
 id uuid primary key default gen_random_uuid(),channel text not null check(channel in ('mail','note','chat','response','comment','signal')),
 sender text not null,recipient text not null,subject text not null default '' check(length(subject)<=120),
 body text not null check(length(btrim(body)) between 1 and 32000),
 entry uuid references public.portal_entries(id) on delete cascade,created_at timestamptz not null default now(),
 check((channel in ('response','comment'))=(entry is not null)));
create index letter_inbox on public.portal_letters(recipient,created_at desc);
create index letter_outbox on public.portal_letters(sender,created_at desc);
create index letter_thread on public.portal_letters(entry);
create unique index one_submission on public.portal_letters(entry,sender) where channel='response';
create function wiki_private.portal_guard() returns trigger language plpgsql security definer set search_path='' as $$
declare actor text:=wiki_private.portal_actor(); post public.portal_entries%rowtype;
begin
 if tg_table_name='portal_entries' then
  if tg_op='UPDATE' and old.kind='forms' and exists(select from public.portal_letters where entry=old.id) then raise exception 'FORM_LOCKED';end if;
  if tg_op='INSERT' and exists(select from public.portal_entries where author=actor and created_at>now()-interval '5 seconds') then raise exception 'SLOW_DOWN';end if;
  new.author:=actor;new.updated_at:=now();return new;
 end if;
 new.sender:=actor;
 if (select count(*) from public.portal_letters where sender=actor and created_at>now()-interval '10 seconds')>=12 then raise exception 'SLOW_DOWN';end if;
 if new.entry is not null then
  select * into post from public.portal_entries where id=new.entry;
  if not found or (new.channel='response')<>(post.kind='forms') then raise exception 'INVALID_ENTRY';end if;
  new.recipient:=post.author;
 end if;
 if not exists(select from wiki_private.editors where alias=new.recipient) then raise exception 'NO_RECIPIENT';end if;
 return new;
end $$;
revoke all on function wiki_private.portal_guard() from public,anon,authenticated;
create trigger guard_entry before insert or update on public.portal_entries for each row execute function wiki_private.portal_guard();
create trigger guard_letter before insert on public.portal_letters for each row execute function wiki_private.portal_guard();
alter table public.portal_entries enable row level security;
alter table public.portal_letters enable row level security;
revoke all on public.portal_entries,public.portal_letters from public,anon,authenticated;
grant select on public.portal_entries,public.portal_letters to anon,authenticated;
grant insert(kind,title,body,resource),update(title,body,resource),delete on public.portal_entries to authenticated;
grant insert(channel,recipient,subject,body,entry),delete on public.portal_letters to authenticated;
create function wiki_private.portal_moderator() returns boolean language sql stable security definer set search_path='' as $$select wiki_private.is_admin()$$;
revoke all on function wiki_private.portal_moderator() from public,anon,authenticated;
grant execute on function wiki_private.portal_moderator() to authenticated;
create policy entry_read on public.portal_entries for select using(true);
create policy entry_post on public.portal_entries for insert to authenticated with check(author=(select public.member_alias()));
create policy entry_edit on public.portal_entries for update to authenticated using(author=(select public.member_alias())) with check(author=(select public.member_alias()));
create policy entry_delete on public.portal_entries for delete to authenticated using(author=(select public.member_alias()) or (select wiki_private.portal_moderator()));
create policy public_comments on public.portal_letters for select using(channel='comment');
create policy my_letters on public.portal_letters for select to authenticated using((select public.member_alias()) in (sender,recipient));
create policy send_letter on public.portal_letters for insert to authenticated with check(sender=(select public.member_alias()));
create policy retract_letter on public.portal_letters for delete to authenticated using(sender=(select public.member_alias()) or (channel='comment' and (select wiki_private.portal_moderator())));
