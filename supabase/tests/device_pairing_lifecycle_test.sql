BEGIN;
SELECT plan(6);

INSERT INTO auth.users (id, aud, role, email)
VALUES
  ('c1000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'life-a@example.invalid'),
  ('c1000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'life-b@example.invalid');

INSERT INTO public.households (id, time_zone)
VALUES ('c2000000-0000-4000-8000-000000000001', 'America/New_York');

INSERT INTO public.household_members (household_id, user_id, status)
VALUES
  ('c2000000-0000-4000-8000-000000000001', 'c1000000-0000-4000-8000-000000000001', 'active'),
  ('c2000000-0000-4000-8000-000000000001', 'c1000000-0000-4000-8000-000000000002', 'active');

INSERT INTO private.adult_sessions (
  user_id, session_key_hash, created_at, last_activity_at, absolute_expires_at
) VALUES
  ('c1000000-0000-4000-8000-000000000001', decode(repeat('b1', 32), 'hex'), now() - interval '1 hour', now(), now() + interval '6 days'),
  ('c1000000-0000-4000-8000-000000000002', decode(repeat('b2', 32), 'hex'), now() - interval '1 hour', now(), now() + interval '6 days');

SELECT lives_ok(
  $$SELECT * FROM private.create_device_pairing_request(
      decode(repeat('c1', 32), 'hex'), 'kid', 'Lifecycle tablet', NULL
    )$$,
  'lifecycle pairing request can be created'
);

SELECT ok(
  private.approve_device_pairing_request(
    'c1000000-0000-4000-8000-000000000001'::uuid,
    decode(repeat('b1', 32), 'hex'),
    'c2000000-0000-4000-8000-000000000001'::uuid,
    (SELECT id FROM private.device_pairing_requests WHERE token_hash = decode(repeat('c1', 32), 'hex')),
    decode(repeat('c1', 32), 'hex')
  ),
  'first concurrent-style approval succeeds'
);

SELECT ok(
  NOT private.approve_device_pairing_request(
    'c1000000-0000-4000-8000-000000000002'::uuid,
    decode(repeat('b2', 32), 'hex'),
    'c2000000-0000-4000-8000-000000000001'::uuid,
    (SELECT id FROM private.device_pairing_requests WHERE token_hash = decode(repeat('c1', 32), 'hex')),
    decode(repeat('c1', 32), 'hex')
  ),
  'second approval of the same request fails'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM private.claim_device_pairing_request(
      decode(repeat('c1', 32), 'hex'),
      decode(repeat('d1', 32), 'hex')
    )
  ),
  'approved request can be claimed once'
);

UPDATE public.household_devices
SET last_seen_at = now()
WHERE credential_hash = decode(repeat('d1', 32), 'hex');

SELECT lives_ok(
  $$SELECT * FROM private.validate_kid_device_credential(decode(repeat('d1', 32), 'hex'))$$,
  'kid credential still validates inside the last-seen throttle window'
);

SELECT ok(
  (SELECT last_seen_at > now() - interval '1 minute'
   FROM public.household_devices
   WHERE credential_hash = decode(repeat('d1', 32), 'hex')),
  'recent last_seen_at is left unchanged by a throttled validation'
);

SELECT * FROM finish();
ROLLBACK;
