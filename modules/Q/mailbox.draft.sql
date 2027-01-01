-- MAIN review only. Only recipient-owned flags, never exposed to the sender.
create table wiki_private.q_flags(
 owner uuid not null references auth.users(id) on delete cascade,
 letter uuid not null references public.portal_letters(id) on delete cascade,
 seen boolean not null default false,
 archived boolean not null default false,
 primary key(owner,letter)
);
alter table wiki_private.q_flags enable row level security;
revoke all on wiki_private.q_flags from public,anon,authenticated;
create function public.q_mailbox(expected_owner uuid,kind text,folder boolean default false,
 target uuid default null,attribute text default null,enabled boolean default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor text; result jsonb;
begin
 if auth.uid() is null or expected_owner is distinct from auth.uid() or kind is null or kind not in ('mail','note') then
   raise exception 'ACCESS_DENIED' using errcode='42501';
 end if;
 actor:=wiki_private.portal_actor();
 if target is not null then
   if attribute is null or attribute not in ('read','archived') or enabled is null or not exists(
     select 1 from public.portal_letters l where l.id=target and l.recipient=actor and l.channel=kind
   ) then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
   insert into wiki_private.q_flags as f(owner,letter,seen,archived)
   values(expected_owner,target,attribute='read' and enabled,attribute='archived' and enabled)
   on conflict(owner,letter) do update set
    seen=case when attribute='read' then enabled else f.seen end,
    archived=case when attribute='archived' then enabled else f.archived end;
   return '[]'::jsonb;
 end if;
 select coalesce(jsonb_agg(to_jsonb(m) order by m.created_at desc,m.id desc),'[]'::jsonb) into result from (
  select l.id,l.sender,l.recipient,l.subject,l.body,l.created_at,coalesce(f.seen,false) as seen
  from public.portal_letters l left join wiki_private.q_flags f on f.owner=expected_owner and f.letter=l.id
  where l.channel=kind and l.recipient=actor and coalesce(f.archived,false)=folder
  order by l.created_at desc,l.id desc limit 100
 ) m;
 return result;
end $$;
revoke all on function public.q_mailbox(uuid,text,boolean,uuid,text,boolean) from public,anon,authenticated;
grant execute on function public.q_mailbox(uuid,text,boolean,uuid,text,boolean) to authenticated;
