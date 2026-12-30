-- Issue #74: compare the live catalog privilege surface with the approved baseline.
-- This is a read-only catalog test apart from pgTAP's transaction-local test state.
-- Slice 4 (#75): nine public session/device RPCs (register and Kid Mode validation
-- are service_role-only; seven remain authenticated). Twelve private functions;
-- eight SECURITY DEFINER session/device implementations.
BEGIN;
SELECT plan(27);

-- The approved first slice contains exactly these eight public application tables.
SELECT is((
  SELECT count(*)::integer
  FROM pg_catalog.pg_class AS c
  JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relkind IN ('r', 'p')
    AND c.relname IN (
      'households', 'household_members', 'child_profiles', 'household_devices',
      'missions', 'mission_submissions', 'points_ledger', 'household_unlocks'
    )
), 8, 'all eight approved application tables exist');

SELECT is((
  SELECT count(*)::integer
  FROM pg_catalog.pg_class AS c
  JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relkind IN ('r', 'p')
    AND c.relname IN (
      'households', 'household_members', 'child_profiles', 'household_devices',
      'missions', 'mission_submissions', 'points_ledger', 'household_unlocks'
    )
    AND c.relrowsecurity
), 8, 'RLS is enabled on every approved application table');

SELECT is((
  SELECT count(*)::integer
  FROM pg_catalog.pg_policies
  WHERE schemaname = 'public'
    AND tablename IN (
      'households', 'household_members', 'child_profiles', 'household_devices',
      'missions', 'mission_submissions', 'points_ledger', 'household_unlocks'
    )
    AND cmd = 'SELECT'
), 7, 'exactly seven approved SELECT policies exist');

SELECT is((
  SELECT count(*)::integer
  FROM pg_catalog.pg_policies
  WHERE schemaname = 'public'
    AND tablename IN (
      'households', 'household_members', 'child_profiles', 'household_devices',
      'missions', 'mission_submissions', 'points_ledger', 'household_unlocks'
    )
    AND cmd <> 'SELECT'
), 0, 'no client write policies exist on application tables');

SELECT is((
  SELECT count(*)::integer
  FROM pg_catalog.pg_class AS c
  JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname IN (
      'households', 'household_members', 'child_profiles', 'household_devices',
      'missions', 'mission_submissions', 'points_ledger', 'household_unlocks'
    )
    AND (
      has_table_privilege('anon', c.oid, 'SELECT')
      OR has_table_privilege('anon', c.oid, 'INSERT')
      OR has_table_privilege('anon', c.oid, 'UPDATE')
      OR has_table_privilege('anon', c.oid, 'DELETE')
    )
), 0, 'anon has no effective application-table privileges');

SELECT is((
  SELECT count(*)::integer
  FROM pg_catalog.pg_class AS c
  JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname IN (
      'households', 'household_members', 'child_profiles', 'missions',
      'mission_submissions', 'points_ledger', 'household_unlocks'
    )
    AND has_table_privilege('authenticated', c.oid, 'SELECT')
), 7, 'authenticated has SELECT on exactly the seven approved tables');

SELECT is((
  SELECT count(*)::integer
  FROM pg_catalog.pg_class AS c
  JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname IN (
      'households', 'household_members', 'child_profiles', 'missions',
      'mission_submissions', 'points_ledger', 'household_unlocks', 'household_devices'
    )
    AND (
      has_table_privilege('authenticated', c.oid, 'INSERT')
      OR has_table_privilege('authenticated', c.oid, 'UPDATE')
      OR has_table_privilege('authenticated', c.oid, 'DELETE')
    )
), 0, 'authenticated has no application-table write privileges');

SELECT ok(
  NOT has_table_privilege('authenticated', 'public.household_devices', 'SELECT'),
  'authenticated cannot read household_devices'
);

SELECT is((
  SELECT count(*)::integer
  FROM pg_catalog.pg_class AS c
  JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relkind IN ('v', 'm')
), 0, 'no public views or materialized views exist in the approved baseline');

SELECT is((
  SELECT count(*)::integer
  FROM pg_catalog.pg_proc AS p
  JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname IN (
      'register_adult_session',
      'validate_adult_session',
      'revoke_all_adult_sessions_for_caller',
      'revoke_adult_session',
      'validate_device_credential',
      'revoke_household_device',
      'issue_household_device',
      'validate_device_credential_server',
      'revoke_all_household_devices_for_caller'
    )
), 9, 'nine approved session/device public RPC wrappers exist');

SELECT is((
  SELECT count(*)::integer
  FROM pg_catalog.pg_proc AS p
  JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname NOT IN (
      'register_adult_session',
      'validate_adult_session',
      'revoke_all_adult_sessions_for_caller',
      'revoke_adult_session',
      'validate_device_credential',
      'revoke_household_device',
      'issue_household_device',
      'validate_device_credential_server',
      'revoke_all_household_devices_for_caller'
    )
), 0, 'no unreviewed public functions exist beyond session/device RPCs');

SELECT is((
  SELECT count(*)::integer
  FROM pg_catalog.pg_class AS c
  JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relkind = 'S'
), 0, 'no public sequences exist in the approved baseline');

SELECT is((
  SELECT count(*)::integer
  FROM pg_catalog.pg_class AS c
  JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
  WHERE n.nspname = 'private'
    AND c.relkind IN ('v', 'm', 'S')
), 0, 'private schema has no views or sequences in the approved baseline');

SELECT is((
  SELECT count(*)::integer
  FROM pg_catalog.pg_proc AS p
  JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
  WHERE n.nspname = 'private'
), 12, 'private schema contains the twelve reviewed functions');

SELECT is((
  SELECT count(*)::integer
  FROM pg_catalog.pg_proc AS p
  JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
  WHERE n.nspname = 'private'
    AND p.prosecdef
), 8, 'exactly eight private SECURITY DEFINER session/device functions');

SELECT is((
  SELECT count(*)::integer
  FROM pg_catalog.pg_proc AS p
  JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
  WHERE n.nspname IN ('public', 'private')
    AND has_function_privilege('anon', p.oid, 'EXECUTE')
), 0, 'anon cannot execute any public/private functions');

SELECT is((
  SELECT count(*)::integer
  FROM pg_catalog.pg_proc AS p
  JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
  WHERE n.nspname = 'private'
    AND has_function_privilege('authenticated', p.oid, 'EXECUTE')
), 0, 'authenticated cannot execute private functions');

SELECT is((
  SELECT count(*)::integer
  FROM pg_catalog.pg_proc AS p
  JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND has_function_privilege('authenticated', p.oid, 'EXECUTE')
    AND p.proname IN (
      'validate_adult_session',
      'revoke_all_adult_sessions_for_caller',
      'revoke_adult_session',
      'validate_device_credential',
      'revoke_household_device',
      'issue_household_device',
      'revoke_all_household_devices_for_caller'
    )
), 7, 'authenticated can execute exactly the seven client-facing session/device RPCs');

SELECT ok(
  NOT has_function_privilege('authenticated', 'public.register_adult_session(uuid,bytea)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.validate_device_credential_server(bytea)', 'EXECUTE'),
  'register and Kid Mode validation RPCs are not granted to authenticated'
);

SELECT is((
  SELECT count(*)::integer
  FROM pg_catalog.pg_proc AS p
  JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND has_function_privilege('authenticated', p.oid, 'EXECUTE')
    AND p.proname NOT IN (
      'register_adult_session',
      'validate_adult_session',
      'revoke_all_adult_sessions_for_caller',
      'revoke_adult_session',
      'validate_device_credential',
      'revoke_household_device',
      'issue_household_device',
      'validate_device_credential_server',
      'revoke_all_household_devices_for_caller'
    )
), 0, 'authenticated has no EXECUTE on unreviewed public functions');

SELECT is((
  SELECT count(*)::integer
  FROM pg_catalog.pg_proc AS p
  JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
  CROSS JOIN LATERAL aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) AS a
  WHERE n.nspname IN ('public', 'private')
    AND a.grantee = 0
    AND a.privilege_type = 'EXECUTE'
), 0, 'PUBLIC has no EXECUTE grant on public/private functions');

SELECT ok(
  NOT has_schema_privilege('anon', 'private', 'USAGE')
  AND NOT has_schema_privilege('authenticated', 'private', 'USAGE'),
  'private schema is not usable by client roles'
);

SELECT ok(
  NOT (SELECT rolbypassrls FROM pg_catalog.pg_roles WHERE rolname = 'anon')
  AND NOT (SELECT rolbypassrls FROM pg_catalog.pg_roles WHERE rolname = 'authenticated'),
  'anon and authenticated do not bypass RLS'
);

SELECT ok(
  (SELECT rolbypassrls FROM pg_catalog.pg_roles WHERE rolname = 'service_role'),
  'service_role is RLS-bypassing and therefore a privileged server context'
);

SELECT ok(
  NOT has_schema_privilege('anon', 'public', 'CREATE')
  AND NOT has_schema_privilege('authenticated', 'public', 'CREATE'),
  'client roles cannot create objects in public schema'
);

SELECT is((
  SELECT count(*)::integer
  FROM pg_catalog.pg_class AS c
  JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relkind IN ('r', 'p', 'v', 'm', 'S', 'f')
    AND c.relname NOT IN (
      'households', 'household_members', 'child_profiles', 'household_devices',
      'missions', 'mission_submissions', 'points_ledger', 'household_unlocks'
    )
), 0, 'no unreviewed public relations are added to the exposed schema');

SELECT is((
  SELECT count(*)::integer
  FROM pg_catalog.pg_proc AS p
  JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
  WHERE n.nspname NOT IN ('pg_catalog', 'information_schema', 'auth', 'storage',
                          'extensions', 'graphql', 'graphql_public', 'realtime',
                          'vault', 'supabase_functions', 'net', 'cron', 'pgbouncer',
                          'pgsodium', 'pgsodium_masks', 'public', 'private')
    AND p.prosecdef
), 0, 'no additional SECURITY DEFINER functions are introduced outside public/private');

SELECT * FROM finish();
ROLLBACK;
