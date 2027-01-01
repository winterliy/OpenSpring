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
begin;
set local request.jwt.claims='{}';
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000001';
set local role authenticated;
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
rollback;
\echo OS-B-002 OK
SQL
} | psql -X -q -v ON_ERROR_STOP=1 -U postgres -h "$dir" -d postgres
