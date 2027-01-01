-- No client may assign a role. A database owner enrolls the verified native UUID.
create table wiki_private.admins(
 user_id uuid primary key references auth.users(id) on delete cascade,
 granted_at timestamptz not null default now()
);
create table wiki_private.audit(
 id bigint generated always as identity primary key,
 actor uuid not null,
 action text not null,
 target text not null,
 created_at timestamptz not null default now()
);
create table public.wiki_policy(
 singleton boolean primary key default true check(singleton),
 notice text not null default '' check(length(notice)<=300),
 paused boolean not null default false
);
insert into public.wiki_policy default values;
create table public.wiki_locks(
 title text primary key
);
alter table wiki_private.admins enable row level security;
alter table wiki_private.audit enable row level security;
alter table public.wiki_policy enable row level security;
alter table public.wiki_locks enable row level security;
revoke all on wiki_private.admins,wiki_private.audit,public.wiki_policy,public.wiki_locks from public,anon,authenticated;
grant select on public.wiki_policy,public.wiki_locks to anon,authenticated;
create policy public_policy on public.wiki_policy for select to anon,authenticated using(true);
create policy public_locks on public.wiki_locks for select to anon,authenticated using(true);

create function wiki_private.native_account(actor uuid) returns boolean
 language sql stable security invoker set search_path='' as $$
 select exists(select from auth.users u where u.id=actor and u.email_confirmed_at is not null
 and u.email is not null and coalesce(u.encrypted_password,'')<>'' and not u.is_anonymous
 and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())
 and u.raw_app_meta_data->>'provider'='email')
 and exists(select from auth.identities where user_id=actor and provider='email')
 and not exists(select from auth.identities where user_id=actor and provider<>'email')
$$;
create function wiki_private.enforce_native() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if not wiki_private.native_account(new.user_id) then raise exception 'NATIVE_ACCOUNT_REQUIRED';end if;
 return new;
end $$;
create trigger native_admin_only before insert or update on wiki_private.admins
 for each row execute function wiki_private.enforce_native();

create function wiki_private.is_admin() returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(auth.uid() is not null
 and exists(select from wiki_private.admins a where a.user_id=auth.uid())
 and wiki_private.native_account(auth.uid())
 and auth.jwt()->'amr' @> '[{"method":"password"}]'::jsonb
 and not exists(select from jsonb_array_elements(auth.jwt()->'amr') m where m->>'method' in ('oauth','otp','recovery','sso/saml','magiclink'))
 and exists(select from auth.sessions s where s.user_id=auth.uid() and s.id::text=auth.jwt()->>'session_id'
 and (s.not_after is null or s.not_after>now())),false)
$$;
create function wiki_private.check_policy() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'LOGIN_REQUIRED' using errcode='42501';end if;
 if wiki_private.is_admin() then return new;end if;
 if exists(select from wiki_private.admins a where a.user_id=auth.uid()) then raise exception 'NATIVE_SESSION_REQUIRED' using errcode='42501';end if;
 if exists(select from public.wiki_policy where paused) or exists(select from public.wiki_locks where title=new.title)
 then raise exception 'EDIT_LOCKED' using errcode='42501';end if;
 return new;
end $$;
create trigger apply_site_policy before insert on public.wiki_revisions for each row execute function wiki_private.check_policy();

create function wiki_private.manage(op text, item text) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();
begin
 if actor is null or not wiki_private.is_admin() then raise exception 'NATIVE_ADMIN_REQUIRED' using errcode='42501';end if;
 if op='notice' then update public.wiki_policy set notice=btrim(item) where singleton;
 elsif op in ('pause','resume') then update public.wiki_policy set paused=(op='pause') where singleton;
 elsif op='lock' then
   if not exists(select from public.wiki_revisions where title=item) then raise exception 'UNKNOWN_TITLE';end if;
   insert into public.wiki_locks values(item) on conflict do nothing;
 elsif op='unlock' then delete from public.wiki_locks where title=item;
 elsif op in ('block','unblock') then
   update wiki_private.editors e set blocked=(op='block') where e.alias=item and e.user_id<>actor
   and not exists(select from wiki_private.admins a where a.user_id=e.user_id);
   if not found then raise exception 'UNKNOWN_OR_PROTECTED_EDITOR';end if;
 elsif op<>'overview' or op is null then raise exception 'UNKNOWN_OPERATION';end if;
 if op<>'overview' then
  insert into wiki_private.audit(actor,action,target) values(actor,op,left(item,300));
 end if;
 return jsonb_build_object(
 'policy',(select to_jsonb(p) from public.wiki_policy p),
 'locked',(select coalesce(jsonb_agg(title),'[]') from public.wiki_locks),
 'editors',(select coalesce(jsonb_agg(jsonb_build_object('alias',e.alias,'blocked',e.blocked) order by e.last_edit desc),'[]')
 from wiki_private.editors e where not exists(select from wiki_private.admins a where a.user_id=e.user_id)),
 'events',(select coalesce(jsonb_agg(r order by id desc),'[]') from (select id,actor,action,target,created_at from wiki_private.audit order by id desc limit 50) r)
 );
end $$;
create function public.wiki_admin(op text, item text default '') returns jsonb
language sql security invoker set search_path='' as $$ select wiki_private.manage(op,item) $$;
revoke all on function wiki_private.native_account(uuid),wiki_private.enforce_native(),wiki_private.is_admin(),wiki_private.check_policy(),wiki_private.manage(text,text),public.wiki_admin(text,text) from public,anon,authenticated;
grant usage on schema wiki_private to authenticated;
grant execute on function wiki_private.manage(text,text),public.wiki_admin(text,text) to authenticated;
