BEGIN;

SELECT plan(51);

-- Synthetic identities and records. All fixtures are rolled back at the end.
INSERT INTO auth.users (id, aud, role, email)
VALUES
  ('10000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'rls-a@example.invalid'),
  ('10000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'rls-b@example.invalid'),
  ('10000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'rls-c@example.invalid');

INSERT INTO public.households (id, time_zone)
VALUES
  ('20000000-0000-0000-0000-000000000001', 'America/New_York'),
  ('20000000-0000-0000-0000-000000000002', 'America/Chicago');

INSERT INTO public.household_members (id, household_id, user_id, status, revoked_at)
VALUES
  ('30000000-0000-0000-0000-000000000001',
   '20000000-0000-0000-0000-000000000001',
   '10000000-0000-0000-0000-000000000001', 'active', NULL),
  ('30000000-0000-0000-0000-000000000002',
   '20000000-0000-0000-0000-000000000001',
   '10000000-0000-0000-0000-000000000002', 'active', NULL),
  ('30000000-0000-0000-0000-000000000003',
   '20000000-0000-0000-0000-000000000002',
   '10000000-0000-0000-0000-000000000003', 'active', NULL),
  ('30000000-0000-0000-0000-000000000004',
   '20000000-0000-0000-0000-000000000002',
   '10000000-0000-0000-0000-000000000001', 'revoked', now());

INSERT INTO public.child_profiles (id, household_id, nickname, avatar_key)
VALUES
  ('40000000-0000-0000-0000-000000000001',
   '20000000-0000-0000-0000-000000000001', 'Child A', 'avatar-a'),
  ('40000000-0000-0000-0000-000000000002',
   '20000000-0000-0000-0000-000000000002', 'Child B', 'avatar-b');

INSERT INTO public.missions
  (id, household_id, assigned_child_id, title, points)
VALUES
  ('50000000-0000-0000-0000-000000000001',
   '20000000-0000-0000-0000-000000000001',
   '40000000-0000-0000-0000-000000000001', 'Mission A', 10),
  ('50000000-0000-0000-0000-000000000002',
   '20000000-0000-0000-0000-000000000002',
   '40000000-0000-0000-0000-000000000002', 'Mission B', 20);

INSERT INTO public.mission_submissions
  (id, household_id, mission_id, child_id, cycle_number)
VALUES
  ('60000000-0000-0000-0000-000000000001',
   '20000000-0000-0000-0000-000000000001',
   '50000000-0000-0000-0000-000000000001',
   '40000000-0000-0000-0000-000000000001', 1),
  ('60000000-0000-0000-0000-000000000002',
   '20000000-0000-0000-0000-000000000002',
   '50000000-0000-0000-0000-000000000002',
   '40000000-0000-0000-0000-000000000002', 1);

-- Use reviewed submissions and matching ledger rows to exercise household scoping.
UPDATE public.mission_submissions
SET status = 'approved', reviewed_at = now(),
    reviewed_by_user_id = '10000000-0000-0000-0000-000000000001'
WHERE id = '60000000-0000-0000-0000-000000000001';

UPDATE public.mission_submissions
SET status = 'approved', reviewed_at = now(),
    reviewed_by_user_id = '10000000-0000-0000-0000-000000000003'
WHERE id = '60000000-0000-0000-0000-000000000002';

INSERT INTO public.points_ledger
  (id, household_id, child_id, submission_id, points_awarded)
VALUES
  ('70000000-0000-0000-0000-000000000001',
   '20000000-0000-0000-0000-000000000001',
   '40000000-0000-0000-0000-000000000001',
   '60000000-0000-0000-0000-000000000001', 10),
  ('70000000-0000-0000-0000-000000000002',
   '20000000-0000-0000-0000-000000000002',
   '40000000-0000-0000-0000-000000000002',
   '60000000-0000-0000-0000-000000000002', 20);

INSERT INTO public.household_unlocks
  (id, household_id, location_key, qualifying_points, threshold_points)
VALUES
  ('80000000-0000-0000-0000-000000000001',
   '20000000-0000-0000-0000-000000000001', 'forest', 10, 10),
  ('80000000-0000-0000-0000-000000000002',
   '20000000-0000-0000-0000-000000000002', 'ocean', 20, 20);

-- Anonymous users have no application-table privileges.
SELECT ok(NOT has_table_privilege('anon', 'public.households', 'SELECT'),
          'anon cannot SELECT households');
SELECT ok(NOT has_table_privilege('anon', 'public.household_members', 'SELECT'),
          'anon cannot SELECT household_members');
SELECT ok(NOT has_table_privilege('anon', 'public.child_profiles', 'SELECT'),
          'anon cannot SELECT child_profiles');
SELECT ok(NOT has_table_privilege('anon', 'public.missions', 'SELECT'),
          'anon cannot SELECT missions');
SELECT ok(NOT has_table_privilege('anon', 'public.mission_submissions', 'SELECT'),
          'anon cannot SELECT mission_submissions');
SELECT ok(NOT has_table_privilege('anon', 'public.points_ledger', 'SELECT'),
          'anon cannot SELECT points_ledger');
SELECT ok(NOT has_table_privilege('anon', 'public.household_unlocks', 'SELECT'),
          'anon cannot SELECT household_unlocks');
SELECT ok(NOT has_table_privilege('anon', 'public.household_devices', 'SELECT'),
          'anon cannot SELECT household_devices');

-- Authenticated adults receive SELECT on exactly the approved seven tables.
SELECT ok(has_table_privilege('authenticated', 'public.households', 'SELECT'),
          'authenticated can SELECT households');
SELECT ok(has_table_privilege('authenticated', 'public.household_members', 'SELECT'),
          'authenticated can SELECT household_members');
SELECT ok(has_table_privilege('authenticated', 'public.child_profiles', 'SELECT'),
          'authenticated can SELECT child_profiles');
SELECT ok(has_table_privilege('authenticated', 'public.missions', 'SELECT'),
          'authenticated can SELECT missions');
SELECT ok(has_table_privilege('authenticated', 'public.mission_submissions', 'SELECT'),
          'authenticated can SELECT mission_submissions');
SELECT ok(has_table_privilege('authenticated', 'public.points_ledger', 'SELECT'),
          'authenticated can SELECT points_ledger');
SELECT ok(has_table_privilege('authenticated', 'public.household_unlocks', 'SELECT'),
          'authenticated can SELECT household_unlocks');

-- No client writes, and no direct device-table access.
SELECT ok(NOT has_table_privilege('authenticated', 'public.households', 'INSERT'),
          'authenticated cannot INSERT households');
SELECT ok(NOT has_table_privilege('authenticated', 'public.households', 'UPDATE'),
          'authenticated cannot UPDATE households');
SELECT ok(NOT has_table_privilege('authenticated', 'public.households', 'DELETE'),
          'authenticated cannot DELETE households');
SELECT ok(NOT has_table_privilege('authenticated', 'public.household_members', 'INSERT'),
          'authenticated cannot INSERT household_members');
SELECT ok(NOT has_table_privilege('authenticated', 'public.household_members', 'UPDATE'),
          'authenticated cannot UPDATE household_members');
SELECT ok(NOT has_table_privilege('authenticated', 'public.household_members', 'DELETE'),
          'authenticated cannot DELETE household_members');
SELECT ok(NOT has_table_privilege('authenticated', 'public.child_profiles', 'INSERT'),
          'authenticated cannot INSERT child_profiles');
SELECT ok(NOT has_table_privilege('authenticated', 'public.child_profiles', 'UPDATE'),
          'authenticated cannot UPDATE child_profiles');
SELECT ok(NOT has_table_privilege('authenticated', 'public.child_profiles', 'DELETE'),
          'authenticated cannot DELETE child_profiles');
SELECT ok(NOT has_table_privilege('authenticated', 'public.missions', 'INSERT'),
          'authenticated cannot INSERT missions');
SELECT ok(NOT has_table_privilege('authenticated', 'public.missions', 'UPDATE'),
          'authenticated cannot UPDATE missions');
SELECT ok(NOT has_table_privilege('authenticated', 'public.missions', 'DELETE'),
          'authenticated cannot DELETE missions');
SELECT ok(NOT has_table_privilege('authenticated', 'public.mission_submissions', 'INSERT'),
          'authenticated cannot INSERT mission_submissions');
SELECT ok(NOT has_table_privilege('authenticated', 'public.mission_submissions', 'UPDATE'),
          'authenticated cannot UPDATE mission_submissions');
SELECT ok(NOT has_table_privilege('authenticated', 'public.mission_submissions', 'DELETE'),
          'authenticated cannot DELETE mission_submissions');
SELECT ok(NOT has_table_privilege('authenticated', 'public.points_ledger', 'INSERT'),
          'authenticated cannot INSERT points_ledger');
SELECT ok(NOT has_table_privilege('authenticated', 'public.points_ledger', 'UPDATE'),
          'authenticated cannot UPDATE points_ledger');
SELECT ok(NOT has_table_privilege('authenticated', 'public.points_ledger', 'DELETE'),
          'authenticated cannot DELETE points_ledger');
SELECT ok(NOT has_table_privilege('authenticated', 'public.household_unlocks', 'INSERT'),
          'authenticated cannot INSERT household_unlocks');
SELECT ok(NOT has_table_privilege('authenticated', 'public.household_unlocks', 'UPDATE'),
          'authenticated cannot UPDATE household_unlocks');
SELECT ok(NOT has_table_privilege('authenticated', 'public.household_unlocks', 'DELETE'),
          'authenticated cannot DELETE household_unlocks');
SELECT ok(NOT has_table_privilege('authenticated', 'public.household_devices', 'SELECT'),
          'authenticated cannot SELECT household_devices');

-- Exercise RLS as adult A, whose active membership is only in household A.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub',
                  '10000000-0000-0000-0000-000000000001', true);

SELECT is((SELECT count(*)::integer FROM public.households), 1,
          'adult A sees only household A');
SELECT is((SELECT count(*)::integer FROM public.household_members), 1,
          'adult A sees only their own active membership');
SELECT is((SELECT count(*)::integer FROM public.child_profiles), 1,
          'adult A sees only household A child profiles');
SELECT is((SELECT count(*)::integer FROM public.missions), 1,
          'adult A sees only household A missions');
SELECT is((SELECT count(*)::integer FROM public.mission_submissions), 1,
          'adult A sees only household A submissions');
SELECT is((SELECT count(*)::integer FROM public.points_ledger), 1,
          'adult A sees only household A ledger rows');
SELECT is((SELECT count(*)::integer FROM public.household_unlocks), 1,
          'adult A sees only household A unlocks');

RESET ROLE;

-- A second active parent in household A has the same household read scope.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub',
                  '10000000-0000-0000-0000-000000000002', true);

SELECT is((SELECT count(*)::integer FROM public.households), 1,
          'adult B sees their shared household');
SELECT is((SELECT count(*)::integer FROM public.household_members), 1,
          'adult B sees only their own active membership');
SELECT is((SELECT count(*)::integer FROM public.child_profiles), 1,
          'adult B sees shared household child profiles');
SELECT is((SELECT count(*)::integer FROM public.missions), 1,
          'adult B sees shared household missions');
SELECT is((SELECT count(*)::integer FROM public.mission_submissions), 1,
          'adult B sees shared household submissions');
SELECT is((SELECT count(*)::integer FROM public.points_ledger), 1,
          'adult B sees shared household ledger rows');
SELECT is((SELECT count(*)::integer FROM public.household_unlocks), 1,
          'adult B sees shared household unlocks');

RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
