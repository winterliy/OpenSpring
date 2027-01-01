-- MAIN review draft. No direct client table access.
create table wiki_private.reports (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 assignee uuid references auth.users(id) on delete set null,
 target text not null check (length(target) between 1 and 200),
 phase text not null check (phase in ('open','resolved','appealed','final')),
 history jsonb not null,
 updated_at timestamptz not null default now()
);
create index on wiki_private.reports (owner_id,updated_at desc,id desc);
create index on wiki_private.reports (updated_at desc,id desc);
alter table wiki_private.reports enable row level security;
revoke all on wiki_private.reports from public, anon, authenticated;

create function wiki_private.report_operation(op text, ticket uuid, subject text, reason text, expected text, prior timestamptz)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 me uuid:=auth.uid();
 staff boolean:=coalesce(wiki_private.is_admin(),false);
 r wiki_private.reports;
 next_phase text;
 stamp timestamptz:=clock_timestamp();
 entry jsonb;
begin
 if me is null or not coalesce(wiki_private.native_account(me),false)
 or (not staff and exists(select 1 from wiki_private.admins where user_id=me)) then
   raise insufficient_privilege;
 end if;
 if op in ('mine','queue') then
   if op='queue' and not staff then raise insufficient_privilege; end if;
   return (select coalesce(jsonb_agg(t order by t.updated_at desc,t.id desc),'[]'::jsonb)
     from (select id,target,phase,updated_at from wiki_private.reports
       where (op='queue' or owner_id=me) and (prior is null or updated_at<prior or (updated_at=prior and id<ticket))
       order by updated_at desc,id desc limit 21) t);
 end if;
 if op in ('claim','release') then
   if not staff then raise insufficient_privilege; end if;
   select * into strict r from wiki_private.reports where id=ticket for update;
   if r.owner_id=me then raise insufficient_privilege; end if;
   if r.phase not in ('open','appealed') or expected is distinct from r.phase then raise exception 'STALE'; end if;
   if (op='release' and r.assignee is distinct from me)
    or (op='claim' and r.assignee is not null and exists(select from wiki_private.admins where user_id=r.assignee))
    then raise exception 'STALE'; end if;
   update wiki_private.reports set assignee=case when op='claim' then me end,updated_at=clock_timestamp()
     where id=ticket;
   insert into wiki_private.audit(actor,action,target) values(me,'report_'||op,ticket::text);
 end if;
 if op in ('read','claim','release') then
   select * into strict r from wiki_private.reports where id=ticket and (staff or owner_id=me);
   return (to_jsonb(r)-'owner_id'-'assignee') || case when staff then jsonb_build_object('assignment',
     case when r.owner_id=me then 'self'
          when r.assignee=me then 'mine'
          when exists(select from wiki_private.admins where user_id=r.assignee) then 'other'
          else 'free' end) else '{}'::jsonb end;
 end if;
 if coalesce(length(btrim(reason)),0) not between 1 and 1000 then raise exception 'INVALID_REASON'; end if;
 if op='submit' then
   perform pg_advisory_xact_lock(hashtext(me::text));
   if exists(select from wiki_private.reports where owner_id=me and updated_at>now()-interval '30 seconds') then
     raise exception 'SLOW_DOWN';
   end if;
   next_phase:='open';
 elsif op in ('resolve','appeal') then
   select * into strict r from wiki_private.reports where id=ticket and (staff or owner_id=me) for update;
   if expected is distinct from r.phase then raise exception 'STALE'; end if;
   if op='resolve' and staff and me<>r.owner_id and r.phase in ('open','appealed') then
     if r.assignee is not null and r.assignee<>me and exists(select from wiki_private.admins where user_id=r.assignee)
       then raise exception 'STALE'; end if;
     next_phase:=case when r.phase='open' then 'resolved' else 'final' end;
   elsif op='appeal' and r.owner_id=me and r.phase='resolved' then
     next_phase:='appealed';
   else raise insufficient_privilege; end if;
 else raise exception 'UNKNOWN_OPERATION'; end if;
 entry:=jsonb_build_array(jsonb_build_object('phase',next_phase,'note',btrim(reason),'time',stamp));
 if op='submit' then
   insert into wiki_private.reports(owner_id,target,phase,history,updated_at)
    values(me,btrim(subject),next_phase,entry,stamp) returning * into r;
 else
   update wiki_private.reports set assignee=case when op='resolve' then me end,phase=next_phase,history=history||entry,updated_at=stamp
    where id=ticket returning * into r;
 end if;
 if op='resolve' then
   insert into wiki_private.audit(actor,action,target) values(me,'report_'||next_phase,r.id::text);
 end if;
 return to_jsonb(r)-'owner_id'-'assignee';
end $$;
create function public.wiki_reports(op text, ticket uuid default null, subject text default null,
 reason text default null, expected text default null, prior timestamptz default null)
returns jsonb language sql security invoker set search_path='' as $$
 select wiki_private.report_operation(op,ticket,subject,reason,expected,prior)
$$;
revoke all on function public.wiki_reports, wiki_private.report_operation from public,anon;
grant execute on function public.wiki_reports, wiki_private.report_operation to authenticated;
