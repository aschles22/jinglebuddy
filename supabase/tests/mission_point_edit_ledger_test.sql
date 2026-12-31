-- Epic 4: mission point-value edits apply to future completions only.
-- Already-approved ledger rows stay immutable. Synthetic fixtures; rolls back.
BEGIN;
SELECT plan(8);

INSERT INTO auth.users (id, aud, role, email)
VALUES ('d1000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'points-parent@example.invalid');

INSERT INTO public.households (id, time_zone)
VALUES ('d2000000-0000-4000-8000-000000000001', 'America/New_York');

INSERT INTO public.household_members (household_id, user_id, status)
VALUES ('d2000000-0000-4000-8000-000000000001', 'd1000000-0000-4000-8000-000000000001', 'active');

INSERT INTO public.child_profiles (id, household_id, nickname, avatar_key)
VALUES ('d3000000-0000-4000-8000-000000000001', 'd2000000-0000-4000-8000-000000000001', 'Snowflake', 'elf');

INSERT INTO public.missions (id, household_id, created_by_user_id, assigned_child_id, title, points)
VALUES (
  'd4000000-0000-4000-8000-000000000001',
  'd2000000-0000-4000-8000-000000000001',
  'd1000000-0000-4000-8000-000000000001',
  'd3000000-0000-4000-8000-000000000001',
  'Hang the stockings',
  15
);

INSERT INTO public.mission_submissions (id, household_id, mission_id, child_id, cycle_number, status)
VALUES (
  'd5000000-0000-4000-8000-000000000001',
  'd2000000-0000-4000-8000-000000000001',
  'd4000000-0000-4000-8000-000000000001',
  'd3000000-0000-4000-8000-000000000001',
  1,
  'pending_approval'
);

SELECT is(
  public.review_mission_submission(
    'd1000000-0000-4000-8000-000000000001',
    'd2000000-0000-4000-8000-000000000001',
    'd5000000-0000-4000-8000-000000000001',
    'approve'
  ),
  'approved',
  'approval awards the mission point value in effect at approval'
);

SELECT is(
  (SELECT points_awarded FROM public.points_ledger WHERE submission_id = 'd5000000-0000-4000-8000-000000000001'),
  15,
  'ledger stores the approved award'
);

UPDATE public.missions
SET points = 25, updated_at = now()
WHERE id = 'd4000000-0000-4000-8000-000000000001';

SELECT is(
  (SELECT points FROM public.missions WHERE id = 'd4000000-0000-4000-8000-000000000001'),
  25,
  'parent can change the mission point value after approval'
);

SELECT is(
  (SELECT points_awarded FROM public.points_ledger WHERE submission_id = 'd5000000-0000-4000-8000-000000000001'),
  15,
  'editing the mission point value does not rewrite the approved ledger row'
);

SELECT throws_ok(
  $$UPDATE public.points_ledger SET points_awarded = 25 WHERE submission_id = 'd5000000-0000-4000-8000-000000000001'$$,
  '55000',
  'Points ledger rows are immutable',
  'ordinary updates cannot change an awarded ledger row'
);

INSERT INTO public.missions (id, household_id, created_by_user_id, assigned_child_id, title, points)
VALUES (
  'd4000000-0000-4000-8000-000000000002',
  'd2000000-0000-4000-8000-000000000001',
  'd1000000-0000-4000-8000-000000000001',
  'd3000000-0000-4000-8000-000000000001',
  'Set the table',
  10
);

INSERT INTO public.mission_submissions (id, household_id, mission_id, child_id, cycle_number, status)
VALUES (
  'd5000000-0000-4000-8000-000000000002',
  'd2000000-0000-4000-8000-000000000001',
  'd4000000-0000-4000-8000-000000000002',
  'd3000000-0000-4000-8000-000000000001',
  1,
  'pending_approval'
);

UPDATE public.missions
SET points = 20, updated_at = now()
WHERE id = 'd4000000-0000-4000-8000-000000000002';

SELECT is(
  public.review_mission_submission(
    'd1000000-0000-4000-8000-000000000001',
    'd2000000-0000-4000-8000-000000000001',
    'd5000000-0000-4000-8000-000000000002',
    'approve'
  ),
  'approved',
  'a later approval uses the edited point value'
);

SELECT is(
  (SELECT points_awarded FROM public.points_ledger WHERE submission_id = 'd5000000-0000-4000-8000-000000000002'),
  20,
  'future completion receives the edited point value'
);

SELECT is(
  (SELECT coalesce(sum(points_awarded), 0)::integer FROM public.points_ledger WHERE household_id = 'd2000000-0000-4000-8000-000000000001'),
  35,
  'household awarded total is the sum of immutable ledger rows'
);

SELECT * FROM finish();
ROLLBACK;
