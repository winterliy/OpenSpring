-- Disposable local Supabase only. Never run against a shared or production DB.
-- Apply project migrations first. In a fresh session capable of SET ROLE
-- authenticated, set these session parameters before running the entire file:
-- SET os_test.environment = 'isolated';
-- SET os_test.owner_id = '<native fixture UUID>';
-- SET os_test.guest_id = '<different native fixture UUID>';
-- Both fixtures must be confirmed, unblocked non-admin test accounts.
-- Owner must have room for a notebook. No existing notebook is modified.
-- Run with stop-on-error; disconnect or ROLLBACK on failure.
BEGIN;
SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '10s';
SET LOCAL ROLE authenticated;
DO $test$
DECLARE
  owner_uid uuid := current_setting('os_test.owner_id', true)::uuid;
  guest_uid uuid := current_setting('os_test.guest_id', true)::uuid;
  guest_alias text;
  doc jsonb;
  doc_id uuid;
  version_to_try int;
  patch jsonb := '[{"start":0,"end":1,"lines":["guest edit"]}]';
BEGIN
  IF current_setting('os_test.environment', true) IS DISTINCT FROM 'isolated'
     OR owner_uid IS NULL OR guest_uid IS NULL OR owner_uid = guest_uid THEN
    RAISE EXCEPTION 'Require isolated test session and distinct fixture IDs';
  END IF;
  PERFORM set_config('request.jwt.claims', '{}', true);
  PERFORM set_config('request.jwt.claim.sub', guest_uid::text, true);
  guest_alias := public.portal_identity();
  PERFORM set_config('request.jwt.claim.sub', owner_uid::text, true);
  doc := public.notebook('create', content => 'initial',
    heading => 'OS-N-001 isolated regression', collaborator => guest_alias);
  doc_id := (doc->>'id')::uuid;

  -- Guest write wins first. The owner's stale revoke must fail.
  PERFORM set_config('request.jwt.claim.sub', guest_uid::text, true);
  doc := public.save_changes(doc_id, 1, patch);
  IF doc->>'body' IS DISTINCT FROM 'guest edit' THEN
    RAISE EXCEPTION 'Guest write before revoke failed';
  END IF;
  PERFORM set_config('request.jwt.claim.sub', owner_uid::text, true);
  BEGIN
    PERFORM public.notebook('revoke', doc_id, 1);
    RAISE EXCEPTION 'Stale revoke unexpectedly succeeded';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'CONFLICT' THEN RAISE; END IF;
  END;
  doc := public.notebook('read', doc_id);
  doc := public.notebook('revoke', doc_id, (doc->>'rev')::int);
  IF doc->>'guest' IS NOT NULL OR doc->>'rev' IS DISTINCT FROM '3' THEN
    RAISE EXCEPTION 'Revoke failed to advance revision and clear guests';
  END IF;

  -- Revoke wins. Check both stale and current versions to distinguish
  -- permission checks from optimistic concurrency.
  PERFORM set_config('request.jwt.claim.sub', guest_uid::text, true);
  IF public.notebook('list') @> jsonb_build_array(jsonb_build_object('id', doc_id)) THEN
    RAISE EXCEPTION 'Revoked notebook still listed';
  END IF;
  BEGIN
    PERFORM public.notebook('read', doc_id);
    RAISE EXCEPTION 'Revoked guest read succeeded';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'CONFLICT' THEN RAISE; END IF;
  END;
  FOR version_to_try IN 2..3 LOOP
    BEGIN
      PERFORM public.notebook('save', doc_id, version_to_try, 'unexpected');
      RAISE EXCEPTION 'Revoked full save succeeded';
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM <> 'CONFLICT' THEN RAISE; END IF;
    END;
    BEGIN
      PERFORM public.save_changes(doc_id, version_to_try, patch);
      RAISE EXCEPTION 'Revoked patch save succeeded';
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM <> 'CONFLICT' THEN RAISE; END IF;
    END;
  END LOOP;
  PERFORM set_config('request.jwt.claim.sub', owner_uid::text, true);
  doc := public.notebook('read', doc_id);
  IF doc->>'body' IS DISTINCT FROM 'guest edit' OR doc->>'rev' IS DISTINCT FROM '3' THEN
    RAISE EXCEPTION 'Guest changed notebook after revoke';
  END IF;
  PERFORM public.notebook('save', doc_id, 3, 'owner edit');
END;
$test$;
ROLLBACK;
