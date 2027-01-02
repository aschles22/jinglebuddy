BEGIN;
SELECT plan(8);

SELECT ok(
  has_function_privilege('service_role', 'public.household_points_totals(uuid)', 'EXECUTE'),
  'service_role can execute household_points_totals'
);
SELECT ok(
  NOT has_function_privilege('anon', 'public.household_points_totals(uuid)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.household_points_totals(uuid)', 'EXECUTE'),
  'client roles cannot execute household_points_totals'
);
SELECT ok(
  NOT has_function_privilege('anon', 'private.household_points_totals(uuid)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'private.household_points_totals(uuid)', 'EXECUTE')
  AND NOT has_function_privilege('service_role', 'private.household_points_totals(uuid)', 'EXECUTE'),
  'private household_points_totals stays ungranted'
);

INSERT INTO auth.users (id, aud, role, email)
VALUES ('a1000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'points-adult@example.invalid');

INSERT INTO public.households (id, time_zone) VALUES
  ('a2000000-0000-4000-8000-000000000001', 'UTC'),
  ('a2000000-0000-4000-8000-000000000002', 'UTC');

INSERT INTO public.household_members (household_id, user_id, status) VALUES
  ('a2000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001', 'active');

INSERT INTO public.child_profiles (id, household_id, nickname, avatar_key) VALUES
  ('a4000000-0000-4000-8000-000000000001', 'a2000000-0000-4000-8000-000000000001', 'Snowflake', 'elf'),
  ('a4000000-0000-4000-8000-000000000002', 'a2000000-0000-4000-8000-000000000001', 'Comet', 'star'),
  ('a4000000-0000-4000-8000-000000000003', 'a2000000-0000-4000-8000-000000000002', 'Other', 'star');

INSERT INTO public.missions (id, household_id, created_by_user_id, title, points, assigned_child_id) VALUES
  ('a5000000-0000-4000-8000-000000000001', 'a2000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001', 'Hang stockings', 10, 'a4000000-0000-4000-8000-000000000001'),
  ('a5000000-0000-4000-8000-000000000002', 'a2000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001', 'Set the table', 5, 'a4000000-0000-4000-8000-000000000002'),
  ('a5000000-0000-4000-8000-000000000003', 'a2000000-0000-4000-8000-000000000002', 'a1000000-0000-4000-8000-000000000001', 'Other mission', 40, 'a4000000-0000-4000-8000-000000000003');

INSERT INTO public.mission_submissions (id, household_id, mission_id, child_id, cycle_number, status, reviewed_at) VALUES
  ('a6000000-0000-4000-8000-000000000001', 'a2000000-0000-4000-8000-000000000001', 'a5000000-0000-4000-8000-000000000001', 'a4000000-0000-4000-8000-000000000001', 1, 'approved', now()),
  ('a6000000-0000-4000-8000-000000000002', 'a2000000-0000-4000-8000-000000000001', 'a5000000-0000-4000-8000-000000000002', 'a4000000-0000-4000-8000-000000000002', 1, 'approved', now()),
  ('a6000000-0000-4000-8000-000000000003', 'a2000000-0000-4000-8000-000000000002', 'a5000000-0000-4000-8000-000000000003', 'a4000000-0000-4000-8000-000000000003', 1, 'approved', now());

INSERT INTO public.points_ledger (id, household_id, child_id, submission_id, points_awarded) VALUES
  ('a7000000-0000-4000-8000-000000000001', 'a2000000-0000-4000-8000-000000000001', 'a4000000-0000-4000-8000-000000000001', 'a6000000-0000-4000-8000-000000000001', 10),
  ('a7000000-0000-4000-8000-000000000002', 'a2000000-0000-4000-8000-000000000001', 'a4000000-0000-4000-8000-000000000002', 'a6000000-0000-4000-8000-000000000002', 5),
  ('a7000000-0000-4000-8000-000000000003', 'a2000000-0000-4000-8000-000000000002', 'a4000000-0000-4000-8000-000000000003', 'a6000000-0000-4000-8000-000000000003', 40);

SELECT is(
  (SELECT COALESCE(SUM(points), 0)::integer FROM public.household_points_totals('a2000000-0000-4000-8000-000000000001')),
  15,
  'household totals match the ledger sum'
);
SELECT is(
  (SELECT points FROM public.household_points_totals('a2000000-0000-4000-8000-000000000001') WHERE child_id = 'a4000000-0000-4000-8000-000000000001'),
  10,
  'per-child totals stay household-scoped'
);
SELECT is(
  (SELECT COALESCE(SUM(points), 0)::integer FROM public.household_points_totals('a2000000-0000-4000-8000-000000000002')),
  40,
  'another household keeps its own totals'
);
SELECT is(
  (SELECT count(*)::integer FROM public.household_points_totals('a2000000-0000-4000-8000-000000000001') WHERE child_id = 'a4000000-0000-4000-8000-000000000003'),
  0,
  'foreign child totals are not returned'
);
SELECT is(
  (SELECT count(*)::integer FROM public.household_points_totals(NULL)),
  0,
  'a missing household returns no totals'
);

SELECT * FROM finish();
ROLLBACK;
