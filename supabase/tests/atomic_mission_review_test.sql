-- Chunk 3: atomic approval + exactly-once points awards. Synthetic fixtures only.
BEGIN;
SELECT plan(8);

INSERT INTO auth.users (id, aud, role, email)
VALUES ('c1000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'review-parent@example.invalid');

INSERT INTO public.households (id, time_zone)
VALUES ('c2000000-0000-4000-8000-000000000001', 'America/New_York');

INSERT INTO public.household_members (household_id, user_id, status)
VALUES ('c2000000-0000-4000-8000-000000000001', 'c1000000-0000-4000-8000-000000000001', 'active');

INSERT INTO public.child_profiles (id, household_id, nickname, avatar_key)
VALUES ('c3000000-0000-4000-8000-000000000001', 'c2000000-0000-4000-8000-000000000001', 'Snowflake', 'elf');

INSERT INTO public.missions (id, household_id, created_by_user_id, assigned_child_id, title, points)
VALUES (
  'c4000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c1000000-0000-4000-8000-000000000001',
  'c3000000-0000-4000-8000-000000000001',
  'Hang the stockings',
  15
);

INSERT INTO public.mission_submissions (id, household_id, mission_id, child_id, cycle_number, status)
VALUES (
  'c5000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  'c3000000-0000-4000-8000-000000000001',
  1,
  'pending_approval'
);

SELECT is(
  public.review_mission_submission(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c5000000-0000-4000-8000-000000000001',
    'approve'
  ),
  'approved',
  'first approval succeeds'
);

SELECT is(
  (SELECT status FROM public.mission_submissions WHERE id = 'c5000000-0000-4000-8000-000000000001'),
  'approved',
  'submission is approved'
);

SELECT is(
  (SELECT count(*)::integer FROM public.points_ledger WHERE submission_id = 'c5000000-0000-4000-8000-000000000001'),
  1,
  'approval writes exactly one ledger row'
);

SELECT is(
  public.review_mission_submission(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c5000000-0000-4000-8000-000000000001',
    'approve'
  ),
  'already_approved',
  'retry after approval is idempotent'
);

SELECT is(
  (SELECT count(*)::integer FROM public.points_ledger WHERE submission_id = 'c5000000-0000-4000-8000-000000000001'),
  1,
  'retry does not award a second time'
);

INSERT INTO public.missions (id, household_id, created_by_user_id, assigned_child_id, title, points)
VALUES (
  'c4000000-0000-4000-8000-000000000002',
  'c2000000-0000-4000-8000-000000000001',
  'c1000000-0000-4000-8000-000000000001',
  'c3000000-0000-4000-8000-000000000001',
  'Set out cocoa',
  10
);

INSERT INTO public.mission_submissions (id, household_id, mission_id, child_id, cycle_number, status)
VALUES (
  'c5000000-0000-4000-8000-000000000002',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  'c3000000-0000-4000-8000-000000000001',
  1,
  'pending_approval'
);

SELECT is(
  public.review_mission_submission(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c5000000-0000-4000-8000-000000000002',
    'redo'
  ),
  'redo_requested',
  'redo updates the pending submission'
);

SELECT is(
  (SELECT count(*)::integer FROM public.points_ledger WHERE submission_id = 'c5000000-0000-4000-8000-000000000002'),
  0,
  'redo awards no points'
);

SELECT ok(
  has_function_privilege('service_role', 'public.review_mission_submission(uuid, uuid, uuid, text)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.review_mission_submission(uuid, uuid, uuid, text)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.review_mission_submission(uuid, uuid, uuid, text)', 'EXECUTE'),
  'review RPC is service_role only'
);

SELECT * FROM finish();
ROLLBACK;
