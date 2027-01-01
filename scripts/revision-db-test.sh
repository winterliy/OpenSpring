#!/usr/bin/env bash
# MAIN only. A new cluster on a private Unix socket, no TCP or project credentials.
set -euo pipefail
cd "$(dirname "$0")/.."
unset PGHOSTADDR PGSERVICE PGSERVICEFILE PGOPTIONS PGPORT PGDATABASE
umask 077
dir=$(mktemp -d /tmp/os-revisions.XXXXXXXX)
cleanup() {
  if [[ -f "$dir/data/postmaster.pid" ]]; then
    pg_ctl -D "$dir/data" -m fast -w stop >/dev/null || return 1
  fi
  rm -rf -- "$dir"
}
trap cleanup EXIT
# Build the actual Writer patches, selecting the local change for a conflict.
node --input-type=module > "$dir/patches.sql" <<'JS'
import assert from "node:assert/strict";
import {merge, changes} from "./merge-core.ts";
const base = "---\ntitle: Spring\n---\nfirst\nsecond";
const remote = base.replace("first","remote");
for (const same of [false,true]) {
  const mine = base.replace(same?"first":"second","local");
  const chunks = merge(base,mine,remote);
  assert.equal(chunks.filter(x=>!Array.isArray(x)).length,Number(same));
  const next = chunks.flatMap(x=>Array.isArray(x)?x:x.mine).join("\n");
  assert.equal(next, same?mine:remote.replace("second","local"));
  const patch = JSON.stringify(changes(remote,next));
  console.log("\\set "+(same?"resolved":"merged")+" '"+patch+"'");
}
JS
initdb -U postgres -D "$dir/data" -E UTF8 --locale=C --no-sync >/dev/null
pg_ctl -D "$dir/data" -l "$dir/log" -o "-h '' -k $dir" -w start >/dev/null
{
cat <<'SQL'
begin;
create role anon;
create role authenticated;
create role service_role;
create schema auth;
create schema storage;
create schema vault;
create table vault.decrypted_secrets(name text primary key,decrypted_secret text);
create function vault.create_secret(text,text) returns void language sql as $$ insert into vault.decrypted_secrets values($2,$1) $$;
create table auth.users(id uuid primary key,email_confirmed_at timestamptz default now(),
 email text default 'test@example.invalid', encrypted_password text default 'fixture',
 is_anonymous boolean default false, deleted_at timestamptz, banned_until timestamptz,
 raw_app_meta_data jsonb default '{"provider":"email"}');
create table auth.identities(user_id uuid,provider text);
create table auth.sessions(id uuid,user_id uuid,user_agent text,created_at timestamptz,not_after timestamptz);
create function auth.uid() returns uuid language sql as $$
 select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create function auth.jwt() returns jsonb language sql as $$
 select current_setting('request.jwt.claims',true)::jsonb $$;
grant usage on schema auth to authenticated,anon;
create table storage.buckets(id text primary key,name text,public bool,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(bucket_id text,owner_id text,name text,metadata jsonb,created_at timestamptz);
SQL
for migration in supabase/migrations/*.sql; do printf '\\i %s\n' "$migration"; done
cat "$dir/patches.sql"
cat <<'SQL'
set os_test.environment='isolated';
set os_test.owner_id='00000000-0000-4000-8000-000000000001';
set os_test.guest_id='00000000-0000-4000-8000-000000000002';
insert into auth.users(id) values(current_setting('os_test.owner_id')::uuid),(current_setting('os_test.guest_id')::uuid);
insert into auth.identities select id,'email' from auth.users;
commit;
\i modules/N/revoke-test.sql
\echo OS-N-001 OK
-- Synthetic endpoints and credentials. No production network access.
begin;
insert into wiki_private.editors(user_id) select id from auth.users on conflict do nothing;
set local request.jwt.claims='{}';
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000001';
do $$ declare src uuid:=auth.uid();dst uuid:=current_setting('os_test.guest_id')::uuid;
 ep text:='https://fcm.googleapis.com/fcm/send/fixture'; mid uuid;begin
 assert not has_function_privilege('authenticated','public.os_push_key(text)','EXECUTE');
 assert not has_function_privilege('anon','public.os_push(text,uuid,text,text[],uuid)','EXECUTE');
 assert not has_function_privilege('authenticated','public.os_push(text,uuid,text,text[],uuid)','EXECUTE');
 assert public.os_push_key('fixture')='fixture' and public.os_push_key('another')='fixture';
 perform public.os_push('save',dst,ep,array['mail']);
 perform public.os_push('remove',src,ep);
 insert into public.portal_letters(created_at,channel,recipient,body) values(clock_timestamp(),'mail',(select alias from wiki_private.editors where user_id=dst),'test') returning id into mid;
 assert public.os_push('send',dst,msg=>mid)='[]'::jsonb;
 assert public.os_push('send',src,msg=>mid)->0->>'device'=ep;
 assert public.os_push('send',src,msg=>mid)='[]'::jsonb;
 insert into public.portal_letters(created_at,channel,recipient,body) values(clock_timestamp(),'note',(select alias from wiki_private.editors where user_id=dst),'test') returning id into mid;
 assert public.os_push('send',src,msg=>mid)='[]'::jsonb;
 perform public.os_push('remove',dst,ep);
 assert not exists(select from wiki_private.push_devices);
end $$;
rollback;
\echo push OK
begin;
set local request.jwt.claims='{}';
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000001';
insert into auth.sessions(id,user_id,created_at) values('00000000-0000-4000-8000-000000000004',auth.uid(),now());
set local role authenticated;
do $$ begin
 begin perform public.account_closure('request');raise exception 'unverified accepted';
 exception when raise_exception then if sqlerrm<>'RECENT_LOGIN_REQUIRED' then raise;end if;end;
 begin perform public.review_closure('list');raise exception 'non admin accepted';exception when insufficient_privilege then null;end;
end $$;
set local request.jwt.claims='{"amr":[{"method":"password"}],"session_id":"00000000-0000-4000-8000-000000000004"}';
do $$ begin
 assert not has_function_privilege('anon','public.account_closure(text)','EXECUTE');
 assert not public.account_closure('status');
 assert public.account_closure('request');
 assert public.account_closure('request');
end $$;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000002';
do $$ begin
 assert not public.account_closure('status');
 assert not public.account_closure('cancel');
end $$;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000001';
do $$ begin
 assert public.account_closure('status');
 assert not public.account_closure('cancel');
end $$;
\echo closure OK
insert into public.wiki_revisions(title,revision,source,summary)
 values ('Spring',1,E'---\ntitle: Spring\n---\nfirst\nsecond','initial');
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000002';
select public.publish_changes('Spring',1,'[{"start":3,"end":4,"lines":["remote"]}]','remote');
reset role;
-- Advance only the fixture's cooldown. All inserts still pass production triggers.
update wiki_private.editors set last_edit=now()-interval '1 minute';
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000001';
set local role authenticated;
do $$ begin
  begin
    perform public.publish_changes('Spring',1,'[{"start":3,"end":4,"lines":["local"]}]','stale');
    raise exception 'stale edit accepted';
  exception when raise_exception then
    if sqlerrm <> 'STALE_REVISION' then raise; end if;
  end;
end $$;
savepoint sibling;
select public.publish_changes('Spring',2,:'resolved','resolved');
do $$ begin
 assert (select source from public.wiki_current where title='Spring' and revision=3)
   = E'---\ntitle: Spring\n---\nlocal\nsecond';
end $$;
rollback to sibling;
select public.publish_changes('Spring',2,:'merged','merged');
do $$ begin
 assert (select source from public.wiki_current where title='Spring' and revision=3)
   = E'---\ntitle: Spring\n---\nremote\nlocal';
 begin
   perform public.page_manage('trash','Spring','',3);
   raise exception 'non-admin trash accepted';
 exception when insufficient_privilege then null; end;
end $$;
\echo OS-B-001 OK
reset role;
insert into auth.sessions(id,user_id) values('00000000-0000-4000-8000-000000000003',auth.uid());
insert into wiki_private.admins(user_id) values(auth.uid());
set local request.jwt.claims='{"amr":[{"method":"password"}],"session_id":"00000000-0000-4000-8000-000000000003"}';
update wiki_private.editors set last_edit=now()-interval '1 minute';
set local role authenticated;
select public.page_manage('move','Spring','Moved',3);
select public.page_manage('trash','Moved','',1);
do $$ begin
 assert not exists(select from public.wiki_current where title='Moved');
 assert (select count(*) from public.wiki_revisions where title='Spring')=3;
end $$;
select public.page_manage('restore','Moved','',1);
do $$ begin
 assert (select source from public.wiki_current where title='Spring')
   = E'---\ntitle: Spring\n---\n#넘겨주기 Moved';
 assert (select source from public.wiki_current where title='Moved')
   = E'---\ntitle: Moved\n---\nremote\nlocal';
 assert (select source from public.wiki_revisions where title='Spring' and revision=1)
   = E'---\ntitle: Spring\n---\nfirst\nsecond';
 assert (select source from public.wiki_revisions where title='Spring' and revision=3)
   = E'---\ntitle: Spring\n---\nremote\nlocal';
end $$;
reset role;
update auth.sessions set created_at=now();
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000002';
insert into auth.sessions(id,user_id,created_at) values('00000000-0000-4000-8000-000000000005',auth.uid(),now());
set local request.jwt.claims='{"amr":[{"method":"password"}],"session_id":"00000000-0000-4000-8000-000000000005"}';
set local role authenticated;
select public.account_closure('request');
reset role;
select set_config('os.ticket',ticket::text,true) from wiki_private.closure_requests;
set local role authenticated;
select public.account_closure('cancel');
select public.account_closure('request');
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000001';
set local request.jwt.claims='{"amr":[{"method":"password"}],"session_id":"00000000-0000-4000-8000-000000000003"}';
do $$ declare t uuid:=(public.review_closure('list')->0->>'ticket')::uuid;
begin
 assert t<>current_setting('os.ticket')::uuid;
 begin perform public.review_closure('review',current_setting('os.ticket')::uuid);raise exception 'stale';
 exception when raise_exception then if sqlerrm<>'STALE_REQUEST' then raise;end if;end;
 begin perform public.review_closure('finish',t,right(t::text,8));raise exception 'unreviewed';
 exception when raise_exception then if sqlerrm<>'CONFIRM_REQUIRED' then raise;end if;end;
 perform public.review_closure('review',t);
 begin perform public.review_closure('finish',t,'no');raise exception 'bad code';
 exception when raise_exception then if sqlerrm<>'CONFIRM_REQUIRED' then raise;end if;end;
 perform set_config('os.ticket',t::text,true);
end $$;
reset role;
insert into storage.objects(owner_id) values(current_setting('os_test.guest_id'));
set local role authenticated;
do $$ declare t text:=current_setting('os.ticket');begin
 begin perform public.review_closure('finish',t::uuid,right(t,8));raise exception 'files ignored';
 exception when raise_exception then if sqlerrm<>'STORAGE_REVIEW_REQUIRED' then raise;end if;end;
end $$;
reset role;
delete from storage.objects where owner_id=current_setting('os_test.guest_id');
set local role authenticated;
select public.review_closure('finish',current_setting('os.ticket')::uuid,right(current_setting('os.ticket'),8));
reset role;
do $$ begin
 assert (select count(*) from auth.users)=1;
 assert exists(select from auth.users where id=auth.uid());
 assert not exists(select from wiki_private.closure_requests);
 assert exists(select from wiki_private.audit where action='closure_finish');
 assert exists(select from public.wiki_current where title='Moved');
end $$;
\echo closure final OK
rollback;
\echo OS-B-002 OK
SQL
} | psql -X -q -v ON_ERROR_STOP=1 -U postgres -h "$dir" -d postgres
