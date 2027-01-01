-- Zero-based, ordered, non-overlapping line edits.
create function public.apply_line_changes(before_text text, edits jsonb) returns text
language plpgsql immutable security invoker set search_path='' as $$
declare lines text[]:=case when before_text='' then array[''] else string_to_array(before_text,E'\n') end;
 pos int:=0; h jsonb; lo int; hi int; result text[]:='{}';
begin
 if before_text is null or edits is null or jsonb_typeof(edits)<>'array' or jsonb_array_length(edits)>2048 or octet_length(edits::text)>1200000 then raise exception 'BAD_PATCH';end if;
 for h in select value from jsonb_array_elements(edits) loop
 lo:=(h->>'start')::integer; hi:=(h->>'end')::integer;
 if lo is null or hi is null or lo<pos or hi<lo or hi>cardinality(lines) or jsonb_typeof(h->'lines') is distinct from 'array' then raise exception 'BAD_PATCH';end if;
 if exists(select from jsonb_array_elements(h->'lines') x where jsonb_typeof(x)<>'string') then raise exception 'BAD_LINE';end if;
 result:=result||lines[pos+1:lo]||array(select jsonb_array_elements_text(h->'lines'));
 pos:=hi;
 end loop;
 return array_to_string(result||lines[pos+1:cardinality(lines)],E'\n');
end $$;
create function public.publish_changes(document_name text, expected integer, edits jsonb, description text) returns void
language plpgsql security invoker set search_path='' as $$
declare original text;
begin
 select source into original from public.wiki_current where title=document_name and revision=expected;
 if not found then raise exception 'STALE_REVISION';end if;
 insert into public.wiki_revisions(title,revision,source,summary) values(document_name,expected+1,public.apply_line_changes(original,edits),description);
end $$;
create or replace function public.notebook(action text, book uuid default null, version integer default null, content text default null, heading text default null, collaborator text default null)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare me text:=wiki_private.portal_actor(); uid uuid:=auth.uid(); entry wiki_private.notebooks;
begin
 if action='list' then
 return coalesce((select jsonb_agg(jsonb_build_object('id',id,'label',label,'guest',guest,'mine',owner_id=uid,'rev',rev) order by changed desc) from wiki_private.notebooks where owner_id=uid or me=any(string_to_array(guest,','))),'[]');
 end if;
 if action in ('create','save') and (content is null or octet_length(content)>200000) then raise exception 'SIZE'; end if;
 if action='create' then
 if heading is null or length(heading) not between 1 and 150 or (select count(*) from wiki_private.notebooks where owner_id=uid)>=30 then raise exception 'LIMIT';end if;
 if collaborator is not null and (length(collaborator) not between 1 and 512 or cardinality(string_to_array(collaborator,','))>12 or exists(select from unnest(string_to_array(collaborator,',')) g where not exists(select from wiki_private.editors where alias=g and not blocked and user_id<>uid))) then raise exception 'BAD_ALIAS';end if;
 insert into wiki_private.notebooks(owner_id,guest,label,body) values(uid,collaborator,heading,content) returning * into entry;
 elsif action='read' then select * into entry from wiki_private.notebooks where id=book and (owner_id=uid or me=any(string_to_array(guest,',')));
 elsif action='save' then update wiki_private.notebooks set rev=rev+1,changed=now(),body=content where id=book and rev=version and (owner_id=uid or me=any(string_to_array(guest,','))) returning * into entry;
 elsif action='delete' then delete from wiki_private.notebooks where id=book and owner_id=uid and rev=version returning * into entry;
 elsif action='revoke' then update wiki_private.notebooks set guest=null,rev=rev+1 where id=book and owner_id=uid and rev=version returning * into entry;
 end if;
 if entry.id is null then raise exception 'CONFLICT';end if;
 return to_jsonb(entry)-'owner_id';
end $$;

create function public.save_changes(book_id uuid, expected integer, edits jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare original jsonb:=public.notebook('read',book_id);
begin
 if (original->>'rev')::integer<>expected then raise exception 'CONFLICT';end if;
 return public.notebook('save',book_id,expected,public.apply_line_changes(original->>'body',edits));
end $$;
revoke all on function public.apply_line_changes(text,jsonb),public.publish_changes(text,integer,jsonb,text),public.save_changes(uuid,integer,jsonb) from public,anon;
grant execute on function public.apply_line_changes(text,jsonb),public.publish_changes(text,integer,jsonb,text),public.save_changes(uuid,integer,jsonb) to authenticated;
