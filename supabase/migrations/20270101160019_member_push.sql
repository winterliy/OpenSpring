create table wiki_private.push_devices (
 endpoint text primary key check (length(endpoint) between 20 and 1800),
 owner_id uuid not null references auth.users on delete cascade,
 channels text[] not null check(cardinality(channels) between 1 and 3 and channels <@ array['mail','note','chat']),
 added timestamptz not null default clock_timestamp()
);
create index push_owner on wiki_private.push_devices(owner_id);
create table wiki_private.push_attempts (
 letter uuid primary key references public.portal_letters on delete cascade,
 sent_at timestamptz not null default now()
);
create index push_time on wiki_private.push_attempts(sent_at);
alter table wiki_private.push_devices enable row level security;
alter table wiki_private.push_attempts enable row level security;
revoke all on wiki_private.push_devices,wiki_private.push_attempts from public,anon,authenticated;

-- Only the Edge service role can provision or read server signing material.
create function public.os_push_key(candidate text default null) returns text
language plpgsql security definer set search_path='' as $$
declare saved text;
begin
 select decrypted_secret into saved from vault.decrypted_secrets where name='os_push_v1';
 if saved is null and candidate is not null then
   perform pg_advisory_xact_lock(hashtextextended('os_push_v1',0));
   select decrypted_secret into saved from vault.decrypted_secrets where name='os_push_v1';
   if saved is null then
     perform vault.create_secret(candidate,'os_push_v1');
     saved:=candidate;
   end if;
 end if;
 return saved;
end $$;
create function public.os_push(op text,actor uuid,device text default null,topics text[] default null,msg uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare l public.portal_letters;
begin
 if op='save' then
   if not wiki_private.native_account(actor) then raise insufficient_privilege;end if;
   perform pg_advisory_xact_lock(hashtextextended(actor::text,20));
   if (select count(*) from wiki_private.push_devices where owner_id=actor and endpoint<>device)>=5 then raise exception 'DEVICE_LIMIT';end if;
   insert into wiki_private.push_devices(endpoint,owner_id,channels) values(device,actor,topics)
   on conflict(endpoint) do update set channels=excluded.channels,added=clock_timestamp()
   where push_devices.owner_id=actor;
   if not found then raise insufficient_privilege;end if;
 elsif op='remove' then
   delete from wiki_private.push_devices where endpoint=device and owner_id=actor;
 elsif op='send' then
   select p.* into l from public.portal_letters p join wiki_private.editors e on e.alias=p.sender
     where p.id=msg and e.user_id=actor and not e.blocked and p.channel in ('mail','note','chat')
     and p.created_at>=now()-interval '2 minutes';
   if not found then return '[]'::jsonb;end if;
   insert into wiki_private.push_attempts(letter) values(msg) on conflict do nothing;
   if not found then return '[]'::jsonb;end if;
   delete from wiki_private.push_attempts where sent_at<now()-interval '10 minutes';
   return (select coalesce(jsonb_agg(jsonb_build_object('device',d.endpoint,'owner',d.owner_id)),'[]'::jsonb)
     from wiki_private.push_devices d join wiki_private.editors e on d.owner_id=e.user_id
     where e.alias=l.recipient and l.channel=any(d.channels) and d.added<=l.created_at);
 else raise exception 'INVALID_ACTION';end if;
 return 'true'::jsonb;
end $$;
revoke all on function public.os_push_key(text),public.os_push(text,uuid,text,text[],uuid) from public,anon,authenticated;
grant execute on function public.os_push_key(text),public.os_push(text,uuid,text,text[],uuid) to service_role;
