-- Issue #85: Kid Mode mission submission transaction and privilege boundary.
-- Synthetic fixtures only. Entire test rolls back.
BEGIN;

SELECT plan(20);

INSERT INTO auth.users (id, aud, role, email)
VALUES
  ('b1000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'parent-one@example.invalid'),
  ('b1000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'parent-two@example.invalid');

INSERT INTO public.households (id, time_zone)
VALUES
  ('b2000000-0000-4000-8000-000000000001', 'America/New_York'),
  ('b2000000-0000-4000-8000-000000000002', 'America/Chicago');

-- Both parents belong to the same household. Kid Mode submission uses
-- household-scoped kid-mode devices, not parent-mode credentials.
INSERT INTO public.household_members (household_id, user_id, status)
VALUES
  ('b2000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000001', 'active'),
  ('b2000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000002', 'active');

INSERT INTO public.child_profiles (id, household_id, nickname, avatar_key)
VALUES
  ('b3000000-0000-4000-8000-000000000001', 'b2000000-0000-4000-8000-000000000001', 'Sparkle Elf', 'elf'),
  ('b3000000-0000-4000-8000-000000000002', 'b2000000-0000-4000-8000-000000000001', 'Dasher 1', 'reindeer'),
  ('b3000000-0000-4000-8000-000000000003', 'b2000000-0000-4000-8000-000000000002', 'Other Child', 'star');

INSERT INTO public.household_devices (
  id, household_id, credential_hash, paired_by_user_id,
  rolling_expires_at, absolute_expires_at, intended_mode
)
VALUES
  ('b4000000-0000-4000-8000-000000000001',
   'b2000000-0000-4000-8000-000000000001',
   decode(repeat('21', 32), 'hex'),
   'b1000000-0000-4000-8000-000000000001',
   now() + interval '20 days', now() + interval '80 days', 'kid'),
  ('b4000000-0000-4000-8000-000000000002',
   'b2000000-0000-4000-8000-000000000001',
   decode(repeat('22', 32), 'hex'),
   'b1000000-0000-4000-8000-000000000002',
   now() + interval '20 days', now() + interval '80 days', 'kid'),
  ('b4000000-0000-4000-8000-000000000003',
   'b2000000-0000-4000-8000-000000000001',
   decode(repeat('23', 32), 'hex'),
   'b1000000-0000-4000-8000-000000000001',
   now() + interval '20 days', now() + interval '80 days', 'parent');

INSERT INTO public.missions (id, household_id, assigned_child_id, title, points)
VALUES
  ('b5000000-0000-4000-8000-000000000001',
   'b2000000-0000-4000-8000-000000000001',
   'b3000000-0000-4000-8000-000000000001',
   'Set the table', 15),
  ('b5000000-0000-4000-8000-000000000002',
   'b2000000-0000-4000-8000-000000000002',
   'b3000000-0000-4000-8000-000000000003',
   'Other household mission', 10),
  ('b5000000-0000-4000-8000-000000000003',
   'b2000000-0000-4000-8000-000000000001',
   NULL,
   'Unassigned draft', 5),
  ('b5000000-0000-4000-8000-000000000004',
   'b2000000-0000-4000-8000-000000000001',
   'b3000000-0000-4000-8000-000000000002',
   'Other child mission', 20);

SELECT ok(
  has_function_privilege('service_role', 'public.submit_mission_for_device(uuid,uuid,uuid)', 'EXECUTE'),
  'service_role can execute only the narrow submission wrapper'
);
SELECT ok(
  NOT has_function_privilege('anon', 'public.submit_mission_for_device(uuid,uuid,uuid)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.submit_mission_for_device(uuid,uuid,uuid)', 'EXECUTE')
  AND NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_proc AS p
    JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
    CROSS JOIN LATERAL aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) AS a
    WHERE n.nspname = 'public' AND p.proname = 'submit_mission_for_device'
      AND a.grantee = 0 AND a.privilege_type = 'EXECUTE'
  ),
  'PUBLIC, anon, and authenticated cannot execute submission wrapper'
);
SELECT ok(
  NOT has_function_privilege('service_role', 'private.submit_mission_for_device(uuid,uuid,uuid)', 'EXECUTE'),
  'private implementation is not directly executable by service_role'
);

SET LOCAL ROLE service_role;
SELECT public.submit_mission_for_device(
  'b4000000-0000-4000-8000-000000000001',
  'b2000000-0000-4000-8000-000000000001',
  'b5000000-0000-4000-8000-000000000001'
);
RESET ROLE;
SELECT ok(
  EXISTS (
    SELECT 1 FROM public.mission_submissions
    WHERE mission_id = 'b5000000-0000-4000-8000-000000000001' AND cycle_number = 1
  ),
  'service_role can submit an assigned household mission through the narrow wrapper'
);
SELECT is(
  (SELECT child_id FROM public.mission_submissions
   WHERE mission_id = 'b5000000-0000-4000-8000-000000000001' AND cycle_number = 1),
  'b3000000-0000-4000-8000-000000000001'::uuid,
  'child identity is derived from the assigned mission, not client input'
);
SELECT is(
  (SELECT status FROM public.mission_submissions
   WHERE mission_id = 'b5000000-0000-4000-8000-000000000001' AND cycle_number = 1),
  'pending_approval',
  'submission enters pending approval'
);
SELECT is(
  (SELECT count(*)::integer FROM public.points_ledger),
  0,
  'submission awards no points'
);

SELECT lives_ok(
  $$SELECT private.submit_mission_for_device(
    'b4000000-0000-4000-8000-000000000002',
    'b2000000-0000-4000-8000-000000000001',
    'b5000000-0000-4000-8000-000000000004'
  )$$,
  'second kid-mode household device can submit a mission assigned to the other child'
);
SELECT is(
  (SELECT child_id FROM public.mission_submissions
   WHERE mission_id = 'b5000000-0000-4000-8000-000000000004' AND cycle_number = 1),
  'b3000000-0000-4000-8000-000000000002'::uuid,
  'second device submission derives the second child''s identity from mission assignment'
);

SELECT throws_ok(
  $$SELECT private.submit_mission_for_device(
    'b4000000-0000-4000-8000-000000000001',
    'b2000000-0000-4000-8000-000000000001',
    'b5000000-0000-4000-8000-000000000001'
  )$$,
  'P0001',
  'Mission already has a submission for this cycle',
  'duplicate pending submission is rejected'
);

UPDATE public.mission_submissions
SET status = 'redo_requested', reviewed_at = now()
WHERE mission_id = 'b5000000-0000-4000-8000-000000000001' AND cycle_number = 1;

SELECT lives_ok(
  $$SELECT private.submit_mission_for_device(
    'b4000000-0000-4000-8000-000000000001',
    'b2000000-0000-4000-8000-000000000001',
    'b5000000-0000-4000-8000-000000000001'
  )$$,
  'redo-requested mission can be resubmitted as a new cycle'
);
SELECT is(
  (SELECT child_id FROM public.mission_submissions
   WHERE mission_id = 'b5000000-0000-4000-8000-000000000001' AND cycle_number = 2),
  'b3000000-0000-4000-8000-000000000001'::uuid,
  'redo cycle retains the same mission-derived child identity'
);

UPDATE public.mission_submissions
SET status = 'approved', reviewed_at = now()
WHERE mission_id = 'b5000000-0000-4000-8000-000000000001' AND cycle_number = 2;

SELECT throws_ok(
  $$SELECT private.submit_mission_for_device(
    'b4000000-0000-4000-8000-000000000001',
    'b2000000-0000-4000-8000-000000000001',
    'b5000000-0000-4000-8000-000000000001'
  )$$,
  'P0001',
  'Mission already has a submission for this cycle',
  'approved mission is terminal and cannot be resubmitted'
);

SELECT throws_ok(
  $$SELECT private.submit_mission_for_device(
    'b4000000-0000-4000-8000-000000000003',
    'b2000000-0000-4000-8000-000000000001',
    'b5000000-0000-4000-8000-000000000004'
  )$$,
  '42501',
  'Device context is not authorized',
  'parent-mode device cannot submit a Kid Mode mission'
);

SELECT is(
  (SELECT count(*)::integer FROM public.validate_kid_device_credential_server(decode(repeat('23', 32), 'hex'))),
  0,
  'Kid Mode credential validator rejects a parent-mode device hash'
);

SELECT throws_ok(
  $$SELECT private.submit_mission_for_device(
    'b4000000-0000-4000-8000-000000000001',
    'b2000000-0000-4000-8000-000000000002',
    'b5000000-0000-4000-8000-000000000002'
  )$$,
  '42501',
  'Device context is not authorized',
  'client cannot substitute a different household for the trusted device'
);

SELECT throws_ok(
  $$SELECT private.submit_mission_for_device(
    'b4000000-0000-4000-8000-000000000001',
    'b2000000-0000-4000-8000-000000000001',
    'b5000000-0000-4000-8000-000000000002'
  )$$,
  '42501',
  'Mission is not available for submission',
  'device cannot submit a mission in another household'
);

SELECT throws_ok(
  $$SELECT private.submit_mission_for_device(
    'b4000000-0000-4000-8000-000000000001',
    'b2000000-0000-4000-8000-000000000001',
    'b5000000-0000-4000-8000-000000000003'
  )$$,
  '42501',
  'Mission is not available for submission',
  'unassigned mission cannot be submitted'
);

UPDATE public.household_devices
SET rolling_expires_at = now() - interval '1 minute'
WHERE id = 'b4000000-0000-4000-8000-000000000002';

SELECT throws_ok(
  $$SELECT private.submit_mission_for_device(
    'b4000000-0000-4000-8000-000000000002',
    'b2000000-0000-4000-8000-000000000001',
    'b5000000-0000-4000-8000-000000000004'
  )$$,
  '42501',
  'Device context is not authorized',
  'expired device cannot submit'
);

UPDATE public.household_devices
SET revoked_at = now()
WHERE id = 'b4000000-0000-4000-8000-000000000001';

SELECT throws_ok(
  $$SELECT private.submit_mission_for_device(
    'b4000000-0000-4000-8000-000000000001',
    'b2000000-0000-4000-8000-000000000001',
    'b5000000-0000-4000-8000-000000000001'
  )$$,
  '42501',
  'Device context is not authorized',
  'revoked device cannot submit'
);

SELECT * FROM finish();
ROLLBACK;
