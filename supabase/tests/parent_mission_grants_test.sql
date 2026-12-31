BEGIN;
SELECT plan(8);

SELECT ok(has_table_privilege('service_role', 'public.missions', 'SELECT'),
  'service_role can read missions for parent handlers');
SELECT ok(has_table_privilege('service_role', 'public.missions', 'INSERT'),
  'service_role can create missions for parent handlers');
SELECT ok(has_table_privilege('service_role', 'public.missions', 'UPDATE'),
  'service_role can assign missions for parent handlers');
SELECT ok(has_table_privilege('service_role', 'public.child_profiles', 'SELECT'),
  'service_role can read child profiles for parent handlers');
SELECT ok(has_table_privilege('service_role', 'public.mission_submissions', 'SELECT'),
  'service_role can read submissions for parent review');
SELECT ok(has_table_privilege('service_role', 'public.mission_submissions', 'UPDATE'),
  'service_role can review submissions');
SELECT ok(has_table_privilege('service_role', 'public.points_ledger', 'INSERT'),
  'service_role can append points on approval');
SELECT ok(
  NOT has_table_privilege('authenticated', 'public.missions', 'INSERT')
  AND NOT has_table_privilege('anon', 'public.missions', 'SELECT')
  AND NOT has_table_privilege('service_role', 'public.household_devices', 'SELECT'),
  'client roles stay write-denied and device table stays RPC-only'
);

SELECT * FROM finish();
ROLLBACK;
