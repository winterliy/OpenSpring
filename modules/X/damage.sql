-- Draft for MAIN after page governance. No automated sanctions or destructive edits.
create index if not exists wiki_revision_scan_idx
 on public.wiki_revisions(edited_at desc,title,revision desc);

create function public.wiki_damage(
 op text, item text default null, expected int default null, restore int default null
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 current_no int;
 prior_source text;
begin
 if auth.uid() is null or wiki_private.is_admin() is not true then
   raise exception 'ADMIN_REQUIRED' using errcode='42501';
 end if;
 if op='scan' then
   -- Bound work before touching toasted source fields. Never return source text.
   return (
     with recent as materialized (
       select w.title,w.revision,w.edited_at
       from public.wiki_revisions w
       order by w.edited_at desc,w.title,w.revision desc limit 200
     ), heads as materialized (
       select r.* from recent r
       where r.revision>1 and not exists(
         select from public.wiki_revisions n where n.title=r.title and n.revision>r.revision
       ) and not exists(
         select from public.page_state s
         where s.title=r.title and (s.removed or s.destination is not null)
       )
     ), candidates as (
       select w.title,w.revision,p.revision as previous,w.author,w.edited_at,
         case
          when octet_length(p.source)>=300 and octet_length(w.source)*4<=octet_length(p.source)
            then '문서 크기 75% 이상 감소'
          when regexp_count(w.source,'https?://',1,'i') >=
               10+regexp_count(p.source,'https?://',1,'i')
            then '외부 주소 10개 이상 증가'
         end as reason
       from heads h
       join public.wiki_revisions w on (w.title,w.revision)=(h.title,h.revision)
       join public.wiki_revisions p on p.title=h.title and p.revision=h.revision-1
     )
     select coalesce(jsonb_agg(c order by c.edited_at desc,c.title),'[]'::jsonb)
     from candidates c where c.reason is not null
   );
 end if;
 if op is distinct from 'rollback' or item is null or expected is null
    or restore is null or restore<1 or restore>=expected then
   raise exception 'INVALID_RESTORE';
 end if;
 perform pg_advisory_xact_lock(hashtextextended(item,0));
 select w.revision into current_no from public.wiki_revisions w
  where w.title=item order by w.revision desc limit 1;
 if current_no is distinct from expected then raise exception 'STALE_REVISION'; end if;
 select w.source into strict prior_source from public.wiki_revisions w
 where w.title=item and w.revision=restore;
 -- Existing triggers enforce page state, account policy, attribution and edit cooldown.
 insert into public.wiki_revisions(title,revision,source,summary)
 values(item,current_no+1,prior_source,format('훼손 검토 후 r%s에서 r%s 내용 복원',current_no,restore));
 insert into wiki_private.audit(actor,action,target)
 values(auth.uid(),'damage_restore',format('%s · r%s → r%s (r%s 복원)',item,current_no,current_no+1,restore));
 return jsonb_build_object('title',item,'revision',current_no+1);
end $$;
revoke all on function public.wiki_damage(text,text,int,int) from public,anon;
grant execute on function public.wiki_damage(text,text,int,int) to authenticated;
