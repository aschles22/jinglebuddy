BEGIN;
SELECT plan(4);

INSERT INTO auth.users (id, aud, role, email)
VALUES
  ('c1000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'bind-a@example.invalid'),
  ('c1000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'bind-b@example.invalid');

INSERT INTO public.households (id, time_zone)
VALUES
  ('c2000000-0000-4000-8000-000000000001', 'America/New_York'),
  ('c2000000-0000-4000-8000-000000000002', 'America/Chicago');

INSERT INTO public.household_members (household_id, user_id, status)
VALUES
  ('c2000000-0000-4000-8000-000000000001', 'c1000000-0000-4000-8000-000000000001', 'active'),
  ('c2000000-0000-4000-8000-000000000002', 'c1000000-0000-4000-8000-000000000002', 'active');

INSERT INTO private.adult_sessions (
  user_id, session_key_hash, created_at, last_activity_at, absolute_expires_at
)
VALUES
  ('c1000000-0000-4000-8000-000000000001', decode(repeat('b1', 32), 'hex'), now(), now(), now() + interval '6 days'),
  ('c1000000-0000-4000-8000-000000000002', decode(repeat('b2', 32), 'hex'), now(), now(), now() + interval '6 days');

SELECT lives_ok(
  $$SELECT * FROM private.create_device_pairing_request(
      decode(repeat('c3', 32), 'hex'), 'kid', 'Bound tablet', NULL
    )$$,
  'kid pairing request can be created for binding checks'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM private.preview_device_pairing_request(
      'c1000000-0000-4000-8000-000000000001'::uuid,
      decode(repeat('b1', 32), 'hex'),
      'c2000000-0000-4000-8000-000000000001'::uuid,
      (SELECT id FROM private.device_pairing_requests WHERE token_hash = decode(repeat('c3', 32), 'hex')),
      decode(repeat('c3', 32), 'hex')
    )
  ),
  'preview binds the kid request to household A'
);

SELECT ok(
  NOT private.approve_kid_device_pairing_request(
    'c1000000-0000-4000-8000-000000000002'::uuid,
    decode(repeat('b2', 32), 'hex'),
    'c2000000-0000-4000-8000-000000000002'::uuid,
    (SELECT id FROM private.device_pairing_requests WHERE token_hash = decode(repeat('c3', 32), 'hex')),
    decode(repeat('c3', 32), 'hex')
  ),
  'household B cannot rebind and approve a request already bound to household A'
);

SELECT ok(
  private.approve_kid_device_pairing_request(
    'c1000000-0000-4000-8000-000000000001'::uuid,
    decode(repeat('b1', 32), 'hex'),
    'c2000000-0000-4000-8000-000000000001'::uuid,
    (SELECT id FROM private.device_pairing_requests WHERE token_hash = decode(repeat('c3', 32), 'hex')),
    decode(repeat('c3', 32), 'hex')
  ),
  'household A can still approve the request it previewed'
);

SELECT * FROM finish();
ROLLBACK;
