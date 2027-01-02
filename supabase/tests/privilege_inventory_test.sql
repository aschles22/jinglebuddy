-- Issue #74: compare the live catalog privilege surface with the approved baseline.
-- Forty-six approved public RPC overloads. Only validate_adult_session remains authenticated.
-- Thirty-eight private functions; thirty-four SECURITY DEFINER implementations.
BEGIN;
SELECT plan(32);

SELECT is((
  SELECT count(*)::integer FROM pg_catalog.pg_class AS c
  JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
    AND c.relname IN ('households', 'household_members', 'child_profiles', 'household_devices',
      'missions', 'mission_submissions', 'points_ledger', 'household_unlocks')
), 8, 'all eight approved application tables exist');

SELECT is((
  SELECT count(*)::integer FROM pg_catalog.pg_class AS c
  JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
    AND c.relname IN ('households', 'household_members', 'child_profiles', 'household_devices',
      'missions', 'mission_submissions', 'points_ledger', 'household_unlocks')
    AND c.relrowsecurity
), 8, 'RLS is enabled on every approved application table');

SELECT is((
  SELECT count(*)::integer FROM pg_catalog.pg_policies
  WHERE schemaname = 'public' AND tablename IN ('households', 'household_members', 'child_profiles',
      'household_devices', 'missions', 'mission_submissions', 'points_ledger', 'household_unlocks')
    AND cmd = 'SELECT'
), 7, 'exactly seven approved SELECT policies exist');

SELECT is((
  SELECT count(*)::integer FROM pg_catalog.pg_policies
  WHERE schemaname = 'public' AND tablename IN ('households', 'household_members', 'child_profiles',
      'household_devices', 'missions', 'mission_submissions', 'points_ledger', 'household_unlocks')
    AND cmd <> 'SELECT'
), 0, 'no client write policies exist on application tables');

SELECT is((
  SELECT count(*)::integer FROM pg_catalog.pg_class AS c
  JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname IN ('households', 'household_members', 'child_profiles', 'household_devices',
      'missions', 'mission_submissions', 'points_ledger', 'household_unlocks')
    AND (has_table_privilege('anon', c.oid, 'SELECT') OR has_table_privilege('anon', c.oid, 'INSERT')
      OR has_table_privilege('anon', c.oid, 'UPDATE') OR has_table_privilege('anon', c.oid, 'DELETE'))
), 0, 'anon has no effective application-table privileges');

SELECT is((
  SELECT count(*)::integer FROM pg_catalog.pg_class AS c
  JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname IN ('households', 'household_members', 'child_profiles', 'missions',
      'mission_submissions', 'points_ledger', 'household_unlocks')
    AND has_table_privilege('authenticated', c.oid, 'SELECT')
), 7, 'authenticated has SELECT on exactly the seven approved tables');

SELECT is((
  SELECT count(*)::integer FROM pg_catalog.pg_class AS c
  JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname IN ('households', 'household_members', 'child_profiles', 'missions',
      'mission_submissions', 'points_ledger', 'household_unlocks', 'household_devices')
    AND (has_table_privilege('authenticated', c.oid, 'INSERT')
      OR has_table_privilege('authenticated', c.oid, 'UPDATE')
      OR has_table_privilege('authenticated', c.oid, 'DELETE'))
), 0, 'authenticated has no application-table write privileges');

SELECT ok(NOT has_table_privilege('authenticated', 'public.household_devices', 'SELECT'),
  'authenticated cannot read household_devices');

SELECT is((
  SELECT count(*)::integer FROM pg_catalog.pg_class AS c
  JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relkind IN ('v', 'm')
), 0, 'no public views or materialized views exist in the approved baseline');

SELECT is((
  SELECT count(*)::integer FROM pg_catalog.pg_proc AS p
  JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname IN (
      'register_adult_session', 'validate_adult_session', 'revoke_all_adult_sessions_for_caller',
      'revoke_adult_session', 'validate_device_credential', 'revoke_household_device',
      'issue_household_device', 'validate_device_credential_server',
      'revoke_all_household_devices_for_caller', 'submit_mission_for_device','establish_parent_pin','get_parent_pin_hash','reserve_parent_pin_attempt','record_parent_pin_failure','record_parent_pin_success','create_parent_step_up','validate_parent_step_up',
      'create_device_pairing_request','approve_device_pairing_request','claim_device_pairing_request','cancel_device_pairing_request','list_household_devices','validate_kid_device_credential_server','revoke_device_after_failed_claim','rename_household_device','bind_adult_session_to_parent_device','validate_parent_device_credential_server','create_parent_pin_recovery_request','reserve_parent_pin_recovery_completion_attempt','list_parent_pin_recovery_requests','list_parent_pin_recovery_notifications','approve_parent_pin_recovery_request','complete_parent_pin_recovery','cancel_parent_pin_recovery_request','review_mission_submission','preview_device_pairing_request','approve_kid_device_pairing_request','record_household_security_event','list_household_notifications','mark_household_notification_read','inspect_kid_device_credential_status','list_household_adult_emails','bind_pending_pairing_request_household','list_household_pairing_requests','household_points_totals')
), 46, 'forty-six approved session/device, Kid Mode, parent PIN, recovery, pairing, and points public RPC wrappers exist');

SELECT is((
  SELECT count(*)::integer FROM pg_catalog.pg_proc AS p
  JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname NOT IN (
      'register_adult_session', 'validate_adult_session', 'revoke_all_adult_sessions_for_caller',
      'revoke_adult_session', 'validate_device_credential', 'revoke_household_device',
      'issue_household_device', 'validate_device_credential_server',
      'revoke_all_household_devices_for_caller', 'submit_mission_for_device','establish_parent_pin','get_parent_pin_hash','reserve_parent_pin_attempt','record_parent_pin_failure','record_parent_pin_success','create_parent_step_up','validate_parent_step_up',
      'create_device_pairing_request','approve_device_pairing_request','claim_device_pairing_request','cancel_device_pairing_request','list_household_devices','validate_kid_device_credential_server','revoke_device_after_failed_claim','rename_household_device','bind_adult_session_to_parent_device','validate_parent_device_credential_server','create_parent_pin_recovery_request','reserve_parent_pin_recovery_completion_attempt','list_parent_pin_recovery_requests','list_parent_pin_recovery_notifications','approve_parent_pin_recovery_request','complete_parent_pin_recovery','cancel_parent_pin_recovery_request','review_mission_submission','preview_device_pairing_request','approve_kid_device_pairing_request','record_household_security_event','list_household_notifications','mark_household_notification_read','inspect_kid_device_credential_status','list_household_adult_emails','bind_pending_pairing_request_household','list_household_pairing_requests','household_points_totals')
), 0, 'no unreviewed public functions exist beyond approved operation RPCs');

SELECT is((
  SELECT count(*)::integer FROM pg_catalog.pg_class AS c
  JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relkind = 'S'
), 0, 'no public sequences exist in the approved baseline');

SELECT is((
  SELECT count(*)::integer FROM pg_catalog.pg_class AS c
  JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
  WHERE n.nspname = 'private' AND c.relkind IN ('v', 'm', 'S')
), 0, 'private schema has no views or sequences in the approved baseline');

SELECT is((
  SELECT count(*)::integer FROM pg_catalog.pg_proc AS p
  JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace WHERE n.nspname = 'private'
), 38, 'private schema contains the thirty-eight reviewed functions');

SELECT is((
  SELECT count(*)::integer FROM pg_catalog.pg_proc AS p
  JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
  WHERE n.nspname = 'private' AND p.prosecdef
), 34, 'exactly thirty-four private SECURITY DEFINER session/device, Kid Mode, parent PIN, recovery, pairing, review, and points implementations');

SELECT is((
  SELECT count(*)::integer FROM pg_catalog.pg_proc AS p
  JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
  WHERE n.nspname IN ('public', 'private') AND has_function_privilege('anon', p.oid, 'EXECUTE')
), 0, 'anon cannot execute any public/private functions');

SELECT is((
  SELECT count(*)::integer FROM pg_catalog.pg_proc AS p
  JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
  WHERE n.nspname = 'private' AND has_function_privilege('authenticated', p.oid, 'EXECUTE')
), 0, 'authenticated cannot execute private functions');

SELECT is((
  SELECT count(*)::integer FROM pg_catalog.pg_proc AS p
  JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND has_function_privilege('authenticated', p.oid, 'EXECUTE')
), 1, 'authenticated can execute exactly one public function');

SELECT is((
  SELECT count(*)::integer FROM pg_catalog.pg_proc AS p
  JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND has_function_privilege('authenticated', p.oid, 'EXECUTE')
    AND p.proname <> 'validate_adult_session'
), 0, 'authenticated can execute no public function other than validate_adult_session');

SELECT is((
  SELECT count(*)::integer FROM pg_catalog.pg_proc AS p
  JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
  WHERE n.nspname IN ('public', 'private')
    AND has_function_privilege('authenticated', p.oid, 'EXECUTE')
    AND NOT (n.nspname = 'public' AND p.proname = 'validate_adult_session')
), 0, 'authenticated can execute no public or private function other than validate_adult_session');

SELECT ok(
  NOT has_function_privilege('authenticated', 'public.register_adult_session(uuid,bytea)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.validate_device_credential(bytea)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.validate_device_credential_server(bytea)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.revoke_adult_session(uuid,bytea)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.revoke_all_adult_sessions_for_caller(uuid)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.issue_household_device(uuid,uuid,bytea,bytea)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.revoke_household_device(uuid,uuid,bytea)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.revoke_all_household_devices_for_caller(uuid,bytea)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.submit_mission_for_device(uuid,uuid,uuid)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.establish_parent_pin(uuid,uuid,uuid,bytea,text)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.get_parent_pin_hash(uuid)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.reserve_parent_pin_attempt(uuid,uuid)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.record_parent_pin_failure(uuid,uuid)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.record_parent_pin_success(uuid,uuid)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.create_parent_step_up(uuid,uuid,uuid,bytea,bytea)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.validate_parent_step_up(uuid,uuid,uuid,bytea,bytea)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.create_device_pairing_request(bytea,text,text,bytea)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.create_device_pairing_request(bytea,text,text,bytea,bytea)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.validate_kid_device_credential_server(bytea)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.revoke_device_after_failed_claim(uuid)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.rename_household_device(uuid,bytea,uuid,uuid,text)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.bind_adult_session_to_parent_device(uuid,bytea,uuid,uuid)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.validate_parent_device_credential_server(bytea)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.create_parent_pin_recovery_request(uuid,uuid,uuid,bytea,bytea)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.reserve_parent_pin_recovery_completion_attempt(uuid,uuid,uuid,bytea)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.list_parent_pin_recovery_requests(uuid,uuid,uuid,bytea)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.list_parent_pin_recovery_notifications(uuid,uuid,uuid,bytea)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.approve_parent_pin_recovery_request(uuid,uuid,uuid,bytea,uuid)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.complete_parent_pin_recovery(uuid,uuid,uuid,bytea,bytea,text)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.cancel_parent_pin_recovery_request(uuid,uuid,uuid,bytea,bytea)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.approve_device_pairing_request(uuid,bytea,uuid,uuid,bytea)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.claim_device_pairing_request(bytea,bytea)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.cancel_device_pairing_request(uuid,bytea,uuid,uuid)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.list_household_devices(uuid,bytea,uuid)', 'EXECUTE'),
  'register, device validate, session revoke, device mutation, and pairing RPCs are not granted to authenticated'
);

SELECT is((
  SELECT count(*)::integer FROM pg_catalog.pg_proc AS p
  JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND has_function_privilege('authenticated', p.oid, 'EXECUTE')
    AND p.proname NOT IN (
      'register_adult_session', 'validate_adult_session', 'revoke_all_adult_sessions_for_caller',
      'revoke_adult_session', 'validate_device_credential', 'revoke_household_device',
      'issue_household_device', 'validate_device_credential_server',
      'revoke_all_household_devices_for_caller', 'submit_mission_for_device','establish_parent_pin','get_parent_pin_hash','reserve_parent_pin_attempt','record_parent_pin_failure','record_parent_pin_success','create_parent_step_up','validate_parent_step_up',
      'create_device_pairing_request','approve_device_pairing_request','claim_device_pairing_request','cancel_device_pairing_request','list_household_devices','validate_kid_device_credential_server','revoke_device_after_failed_claim','rename_household_device','bind_adult_session_to_parent_device','validate_parent_device_credential_server','create_parent_pin_recovery_request','reserve_parent_pin_recovery_completion_attempt','list_parent_pin_recovery_requests','list_parent_pin_recovery_notifications','approve_parent_pin_recovery_request','complete_parent_pin_recovery','cancel_parent_pin_recovery_request','review_mission_submission','preview_device_pairing_request','approve_kid_device_pairing_request','record_household_security_event','list_household_notifications','mark_household_notification_read','inspect_kid_device_credential_status','list_household_adult_emails','bind_pending_pairing_request_household','list_household_pairing_requests','household_points_totals')
), 0, 'authenticated has no EXECUTE on unreviewed public functions');

SELECT is((
  SELECT count(*)::integer FROM pg_catalog.pg_proc AS p
  JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
  CROSS JOIN LATERAL aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) AS a
  WHERE n.nspname IN ('public', 'private') AND a.grantee = 0 AND a.privilege_type = 'EXECUTE'
), 0, 'PUBLIC has no EXECUTE grant on public/private functions');

SELECT ok(
  NOT has_schema_privilege('anon', 'private', 'USAGE')
  AND NOT has_schema_privilege('authenticated', 'private', 'USAGE')
  AND NOT has_schema_privilege('service_role', 'private', 'USAGE'),
  'private schema is not usable by client roles or service_role'
);

SELECT is((
  SELECT count(*)::integer FROM pg_catalog.pg_class AS c
  JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
  WHERE n.nspname = 'private' AND c.relkind = 'r'
), 11, 'private schema contains the eleven reviewed tables');

SELECT is((
  SELECT count(*)::integer
  FROM pg_catalog.pg_class AS c
  JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
  CROSS JOIN (VALUES ('anon'), ('authenticated'), ('service_role')) AS r(rolname)
  WHERE n.nspname = 'private' AND c.relkind = 'r'
    AND (
      has_table_privilege(r.rolname, c.oid, 'SELECT')
      OR has_table_privilege(r.rolname, c.oid, 'INSERT')
      OR has_table_privilege(r.rolname, c.oid, 'UPDATE')
      OR has_table_privilege(r.rolname, c.oid, 'DELETE')
    )
), 0, 'anon, authenticated, and service_role have no private-table CRUD grants');

SELECT ok(
  has_table_privilege('service_role', 'public.child_profiles', 'SELECT')
  AND NOT has_table_privilege('service_role', 'public.child_profiles', 'INSERT')
  AND has_table_privilege('service_role', 'public.missions', 'SELECT')
  AND has_table_privilege('service_role', 'public.missions', 'INSERT')
  AND has_table_privilege('service_role', 'public.missions', 'UPDATE')
  AND NOT has_table_privilege('service_role', 'public.missions', 'DELETE')
  AND has_table_privilege('service_role', 'public.mission_submissions', 'SELECT')
  AND has_table_privilege('service_role', 'public.mission_submissions', 'UPDATE')
  AND NOT has_table_privilege('service_role', 'public.mission_submissions', 'INSERT')
  AND has_table_privilege('service_role', 'public.points_ledger', 'SELECT')
  AND has_table_privilege('service_role', 'public.points_ledger', 'INSERT')
  AND NOT has_table_privilege('service_role', 'public.points_ledger', 'UPDATE')
  AND NOT has_table_privilege('service_role', 'public.households', 'SELECT')
  AND NOT has_table_privilege('service_role', 'public.household_members', 'SELECT')
  AND NOT has_table_privilege('service_role', 'public.household_devices', 'SELECT')
  AND NOT has_table_privilege('service_role', 'public.household_unlocks', 'SELECT'),
  'service_role public-table grants match the documented CRUD matrix'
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
  SELECT count(*)::integer FROM pg_catalog.pg_class AS c
  JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p', 'v', 'm', 'S', 'f')
    AND c.relname NOT IN ('households', 'household_members', 'child_profiles', 'household_devices',
      'missions', 'mission_submissions', 'points_ledger', 'household_unlocks')
), 0, 'no unreviewed public relations are added to the exposed schema');

SELECT is((
  SELECT count(*)::integer FROM pg_catalog.pg_proc AS p
  JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
  WHERE n.nspname NOT IN ('pg_catalog', 'information_schema', 'auth', 'storage',
                          'extensions', 'graphql', 'graphql_public', 'realtime',
                          'vault', 'supabase_functions', 'net', 'cron', 'pgbouncer',
                          'pgsodium', 'pgsodium_masks', 'public', 'private')
    AND p.prosecdef
), 0, 'no additional SECURITY DEFINER functions are introduced outside public/private');

SELECT * FROM finish();
ROLLBACK;
