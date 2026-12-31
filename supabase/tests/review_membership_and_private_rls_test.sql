-- Chunk 3: review membership, cross-household denial, and private-table RLS.
BEGIN;
SELECT plan(10);

INSERT INTO auth.users (id, aud, role, email)
VALUES
  ('e1000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'review-member@example.invalid'),
  ('e1000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'review-outsider@example.invalid');

INSERT INTO public.households (id, time_zone)
VALUES
  ('e2000000-0000-4000-8000-000000000001', 'America/New_York'),
  ('e2000000-0000-4000-8000-000000000002', 'America/Chicago');

INSERT INTO public.household_members (household_id, user_id, status)
VALUES
  ('e2000000-0000-4000-8000-000000000001', 'e1000000-0000-4000-8000-000000000001', 'active'),
  ('e2000000-0000-4000-8000-000000000002', 'e1000000-0000-4000-8000-000000000002', 'active');

INSERT INTO public.child_profiles (id, household_id, nickname, avatar_key)
VALUES ('e3000000-0000-4000-8000-000000000001', 'e2000000-0000-4000-8000-000000000001', 'Snowflake', 'elf');

INSERT INTO public.missions (id, household_id, created_by_user_id, assigned_child_id, title, points)
VALUES (
  'e4000000-0000-4000-8000-000000000001',
  'e2000000-0000-4000-8000-000000000001',
  'e1000000-0000-4000-8000-000000000001',
  'e3000000-0000-4000-8000-000000000001',
  'Hang the stockings',
  15
);

INSERT INTO public.mission_submissions (id, household_id, mission_id, child_id, cycle_number, status)
VALUES (
  'e5000000-0000-4000-8000-000000000001',
  'e2000000-0000-4000-8000-000000000001',
  'e4000000-0000-4000-8000-000000000001',
  'e3000000-0000-4000-8000-000000000001',
  1,
  'pending_approval'
);

SELECT throws_ok(
  $$SELECT public.review_mission_submission(
      'e1000000-0000-4000-8000-000000000002',
      'e2000000-0000-4000-8000-000000000001',
      'e5000000-0000-4000-8000-000000000001',
      'approve'
    )$$,
  '42501',
  'Invalid review context',
  'a non-member cannot approve another household submission'
);

SELECT throws_ok(
  $$SELECT public.review_mission_submission(
      'e1000000-0000-4000-8000-000000000001',
      'e2000000-0000-4000-8000-000000000002',
      'e5000000-0000-4000-8000-000000000001',
      'approve'
    )$$,
  '42501',
  'Invalid review context',
  'review rejects a forged household selector'
);

SELECT is(
  (SELECT count(*)::integer FROM public.points_ledger WHERE submission_id = 'e5000000-0000-4000-8000-000000000001'),
  0,
  'failed cross-household review awards no points'
);

SELECT is(
  (SELECT count(*)::integer FROM pg_catalog.pg_class AS c
     JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
    WHERE n.nspname = 'private' AND c.relkind = 'r' AND c.relrowsecurity),
  (SELECT count(*)::integer FROM pg_catalog.pg_class AS c
     JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
    WHERE n.nspname = 'private' AND c.relkind = 'r'),
  'RLS is enabled on every private table'
);

SELECT is(
  (SELECT count(*)::integer FROM pg_catalog.pg_policies WHERE schemaname = 'private'),
  0,
  'private tables have no client policies'
);

SELECT ok(
  NOT has_table_privilege('anon', 'private.adult_sessions', 'SELECT')
  AND NOT has_table_privilege('authenticated', 'private.adult_sessions', 'SELECT')
  AND NOT has_table_privilege('anon', 'private.parent_pins', 'SELECT')
  AND NOT has_table_privilege('authenticated', 'private.parent_pins', 'SELECT')
  AND NOT has_table_privilege('anon', 'private.device_pairing_requests', 'SELECT')
  AND NOT has_table_privilege('authenticated', 'private.device_pairing_requests', 'SELECT'),
  'client roles cannot read private session, PIN, or pairing tables'
);

SELECT ok(
  NOT has_function_privilege('anon', 'public.review_mission_submission(uuid, uuid, uuid, text)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.review_mission_submission(uuid, uuid, uuid, text)', 'EXECUTE'),
  'client roles cannot execute mission review'
);

SELECT is(
  public.review_mission_submission(
    'e1000000-0000-4000-8000-000000000001',
    'e2000000-0000-4000-8000-000000000001',
    'e5000000-0000-4000-8000-000000000001',
    'approve'
  ),
  'approved',
  'an active household member can approve'
);

SELECT is(
  (SELECT count(*)::integer FROM public.points_ledger WHERE submission_id = 'e5000000-0000-4000-8000-000000000001'),
  1,
  'authorized approval writes one ledger row'
);

SELECT throws_ok(
  $$SET LOCAL ROLE authenticated; SELECT count(*) FROM private.adult_sessions$$,
  '42501',
  NULL,
  'authenticated cannot query private adult sessions'
);

SELECT * FROM finish();
ROLLBACK;
