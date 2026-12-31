-- Issue #85: device pairing protocol and household-scoped revoke.
-- Synthetic fixtures only. Local stack. Transaction rolled back.
BEGIN;

SELECT plan(27);

INSERT INTO auth.users (id, aud, role, email)
VALUES
  ('b1000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'pair-a@example.invalid'),
  ('b1000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'pair-b@example.invalid'),
  ('b1000000-0000-4000-8000-000000000099', 'authenticated', 'authenticated', 'pair-out@example.invalid');

INSERT INTO public.households (id, time_zone)
VALUES
  ('b2000000-0000-4000-8000-000000000001', 'America/New_York'),
  ('b2000000-0000-4000-8000-000000000002', 'America/Chicago');

INSERT INTO public.household_members (id, household_id, user_id, status, revoked_at)
VALUES
  ('b3000000-0000-4000-8000-000000000001',
   'b2000000-0000-4000-8000-000000000001',
   'b1000000-0000-4000-8000-000000000001', 'active', NULL),
  ('b3000000-0000-4000-8000-000000000002',
   'b2000000-0000-4000-8000-000000000001',
   'b1000000-0000-4000-8000-000000000002', 'active', NULL),
  ('b3000000-0000-4000-8000-000000000099',
   'b2000000-0000-4000-8000-000000000002',
   'b1000000-0000-4000-8000-000000000099', 'active', NULL);

INSERT INTO private.adult_sessions (
  id, user_id, session_key_hash, created_at, last_activity_at, absolute_expires_at, revoked_at
)
VALUES
  ('b4000000-0000-4000-8000-000000000001',
   'b1000000-0000-4000-8000-000000000001',
   decode(repeat('a1', 32), 'hex'),
   now() - interval '1 hour', now() - interval '5 minutes',
   now() + interval '6 days', NULL),
  ('b4000000-0000-4000-8000-000000000002',
   'b1000000-0000-4000-8000-000000000002',
   decode(repeat('a2', 32), 'hex'),
   now() - interval '1 hour', now() - interval '5 minutes',
   now() + interval '6 days', NULL),
  ('b4000000-0000-4000-8000-000000000099',
   'b1000000-0000-4000-8000-000000000099',
   decode(repeat('a9', 32), 'hex'),
   now() - interval '1 hour', now() - interval '5 minutes',
   now() + interval '6 days', NULL);

SELECT lives_ok(
  $$SELECT * FROM private.create_device_pairing_request(
      decode(repeat('c1', 32), 'hex'), 'kid', 'Kitchen tablet', NULL
    )$$,
  'create_device_pairing_request accepts kid mode'
);

SELECT ok(
  (SELECT expires_at > now() + interval '4 minutes'
     AND expires_at < now() + interval '6 minutes'
   FROM private.device_pairing_requests
   WHERE token_hash = decode(repeat('c1', 32), 'hex')),
  'pairing request expires about 5 minutes out'
);

SELECT lives_ok(
  $$SELECT * FROM private.create_device_pairing_request(
      decode(repeat('c2', 32), 'hex'), 'parent', 'Mom phone', NULL
    )$$,
  'create_device_pairing_request accepts parent mode (same rule as kid)'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM private.claim_device_pairing_request(
      decode(repeat('c1', 32), 'hex'),
      decode(repeat('d1', 32), 'hex')
    )
  ),
  'claim before approve returns no rows'
);

SELECT ok(
  NOT private.approve_device_pairing_request(
    'b1000000-0000-4000-8000-000000000099'::uuid,
    decode(repeat('a9', 32), 'hex'),
    'b2000000-0000-4000-8000-000000000001'::uuid,
    (SELECT id FROM private.device_pairing_requests WHERE token_hash = decode(repeat('c1', 32), 'hex')),
    decode(repeat('c1', 32), 'hex')
  ),
  'adult without membership cannot approve pairing into household'
);

SELECT ok(
  private.approve_device_pairing_request(
    'b1000000-0000-4000-8000-000000000001'::uuid,
    decode(repeat('a1', 32), 'hex'),
    'b2000000-0000-4000-8000-000000000001'::uuid,
    (SELECT id FROM private.device_pairing_requests WHERE token_hash = decode(repeat('c1', 32), 'hex')),
    decode(repeat('c1', 32), 'hex')
  ),
  'active household adult can approve pairing request'
);

SELECT ok(
  NOT private.approve_device_pairing_request(
    'b1000000-0000-4000-8000-000000000001'::uuid,
    decode(repeat('a1', 32), 'hex'),
    'b2000000-0000-4000-8000-000000000001'::uuid,
    (SELECT id FROM private.device_pairing_requests WHERE token_hash = decode(repeat('c1', 32), 'hex')),
    decode(repeat('ff', 32), 'hex')
  ),
  'approval rejects token mismatch / already approved'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM private.claim_device_pairing_request(
      decode(repeat('c1', 32), 'hex'),
      decode(repeat('d1', 32), 'hex')
    )
  ),
  'claim after approve issues household device'
);

SELECT ok(
  (SELECT intended_mode = 'kid' AND paired_by_user_id = 'b1000000-0000-4000-8000-000000000001'::uuid
   FROM public.household_devices
   WHERE credential_hash = decode(repeat('d1', 32), 'hex')),
  'claimed device stores intended_mode and paired_by_user_id'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM private.claim_device_pairing_request(
      decode(repeat('c1', 32), 'hex'),
      decode(repeat('d2', 32), 'hex')
    )
  ),
  'replayed claim is rejected'
);

INSERT INTO private.device_pairing_requests (
  id, token_hash, intended_mode, household_id, created_at, expires_at,
  approved_at, approved_by_user_id
) VALUES (
  'b6000000-0000-4000-8000-000000000001',
  decode(repeat('c3', 32), 'hex'),
  'kid',
  'b2000000-0000-4000-8000-000000000001',
  now() - interval '10 minutes',
  now() - interval '1 minute',
  now() - interval '2 minutes',
  'b1000000-0000-4000-8000-000000000001'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM private.claim_device_pairing_request(
      decode(repeat('c3', 32), 'hex'),
      decode(repeat('d3', 32), 'hex')
    )
  ),
  'expired pairing request cannot be claimed'
);

SELECT ok(
  (SELECT count(*)::integer FROM private.list_household_devices(
    'b1000000-0000-4000-8000-000000000002'::uuid,
    decode(repeat('a2', 32), 'hex'),
    'b2000000-0000-4000-8000-000000000001'::uuid
  )) >= 1,
  'any active household adult can list household devices'
);

SELECT ok(
  (SELECT count(*)::integer FROM private.list_household_devices(
    'b1000000-0000-4000-8000-000000000099'::uuid,
    decode(repeat('a9', 32), 'hex'),
    'b2000000-0000-4000-8000-000000000001'::uuid
  )) = 0,
  'outsider cannot list household devices'
);

SELECT ok(
  private.revoke_household_device(
    'b1000000-0000-4000-8000-000000000002'::uuid,
    (SELECT id FROM public.household_devices WHERE credential_hash = decode(repeat('d1', 32), 'hex')),
    decode(repeat('a2', 32), 'hex')
  ),
  'any active household adult can revoke any household device'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM private.validate_device_credential(decode(repeat('d1', 32), 'hex'))
  ),
  'revoked device credential fails validation'
);

-- Parent-device path uses the same approve + claim protocol (split assertions).
SELECT ok(
  private.approve_device_pairing_request(
    'b1000000-0000-4000-8000-000000000001'::uuid,
    decode(repeat('a1', 32), 'hex'),
    'b2000000-0000-4000-8000-000000000001'::uuid,
    (SELECT id FROM private.device_pairing_requests WHERE token_hash = decode(repeat('c2', 32), 'hex')),
    decode(repeat('c2', 32), 'hex')
  ),
  'parent-mode pairing request can be approved by household adult'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM private.claim_device_pairing_request(
      decode(repeat('c2', 32), 'hex'),
      decode(repeat('d4', 32), 'hex')
    )
  ),
  'approved parent-mode request can be claimed'
);

SELECT is(
  (SELECT intended_mode FROM public.household_devices
   WHERE credential_hash = decode(repeat('d4', 32), 'hex')),
  'parent',
  'claimed parent-mode device records intended_mode parent'
);

-- A: a newer QR request from the same installation supersedes only its own pending request.
SELECT lives_ok(
  $$SELECT * FROM private.create_device_pairing_request(
      decode(repeat('e1',32),'hex'),'kid','Install A',decode(repeat('f1',32),'hex'),decode(repeat('ee',32),'hex')
    )$$,
  'installation-bound pairing request can be created'
);
SELECT lives_ok(
  $$SELECT * FROM private.create_device_pairing_request(
      decode(repeat('e2',32),'hex'),'kid','Install A',decode(repeat('f1',32),'hex'),decode(repeat('ee',32),'hex')
    )$$,
  'second request from same installation supersedes the pending request'
);
SELECT ok(
  (SELECT count(*)=1 FROM private.device_pairing_requests
    WHERE installation_hash=decode(repeat('ee',32),'hex')
      AND approved_at IS NULL AND claimed_at IS NULL AND cancelled_at IS NULL),
  'exactly one unapproved pending request remains per installation'
);
SELECT ok(
  NOT EXISTS (SELECT 1 FROM private.validate_kid_device_credential(decode(repeat('d4',32),'hex'))),
  'parent-mode credential cannot establish Kid Mode context'
);
SELECT ok(
  NOT EXISTS (SELECT 1 FROM private.validate_kid_device_credential(decode(repeat('d1',32),'hex'))),
  'revoked kid-mode credential cannot establish Kid Mode context'
);
SELECT ok(
  private.rename_household_device(
    'b1000000-0000-4000-8000-000000000001'::uuid,
    decode(repeat('a1',32),'hex'),
    'b2000000-0000-4000-8000-000000000001'::uuid,
    (SELECT id FROM public.household_devices WHERE credential_hash=decode(repeat('d4',32),'hex')),
    'Renamed parent phone'
  ),
  'active household adult can rename a household device'
);
SELECT ok(
  private.bind_pending_pairing_request_household(
    (SELECT id FROM private.device_pairing_requests WHERE token_hash=decode(repeat('e2',32),'hex')),
    'b2000000-0000-4000-8000-000000000001'::uuid
  ),
  'pending pairing request can be bound to the reviewing household'
);
SELECT ok(
  private.cancel_device_pairing_request(
    'b1000000-0000-4000-8000-000000000001'::uuid,
    decode(repeat('a1',32),'hex'),
    'b2000000-0000-4000-8000-000000000001'::uuid,
    (SELECT id FROM private.device_pairing_requests WHERE token_hash=decode(repeat('e2',32),'hex'))
  ),
  'active household adult can cancel pending pairing request'
);
-- E: remove adult B and prove membership is rechecked at every management operation.
UPDATE public.household_members SET status='revoked', revoked_at=now()
 WHERE user_id='b1000000-0000-4000-8000-000000000002'
   AND household_id='b2000000-0000-4000-8000-000000000001';
SELECT ok(
  NOT private.revoke_household_device(
    'b1000000-0000-4000-8000-000000000002'::uuid,
    (SELECT id FROM public.household_devices WHERE credential_hash=decode(repeat('d4',32),'hex')),
    decode(repeat('a2',32),'hex')
  ),
  'removed adult cannot revoke a household device'
);
SELECT * FROM finish();
ROLLBACK;
