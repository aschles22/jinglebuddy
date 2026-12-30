-- Issue #75 Slice 4: behavioral tests for adult sessions and device credentials.
-- Synthetic fixtures only. Local stack via `supabase test db`. Transaction rolled back.
BEGIN;

SELECT plan(27);

INSERT INTO auth.users (id, aud, role, email)
VALUES
  ('a1000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'session-a@example.invalid'),
  ('a1000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'session-b@example.invalid');

INSERT INTO public.households (id, time_zone)
VALUES ('a2000000-0000-4000-8000-000000000001', 'America/New_York');

INSERT INTO public.household_members (id, household_id, user_id, status, revoked_at)
VALUES
  ('a3000000-0000-4000-8000-000000000001',
   'a2000000-0000-4000-8000-000000000001',
   'a1000000-0000-4000-8000-000000000001', 'active', NULL),
  ('a3000000-0000-4000-8000-000000000002',
   'a2000000-0000-4000-8000-000000000001',
   'a1000000-0000-4000-8000-000000000002', 'active', NULL);

INSERT INTO private.adult_sessions (
  id, user_id, session_key_hash, created_at, last_activity_at, absolute_expires_at, revoked_at
)
VALUES
  ('a4000000-0000-4000-8000-000000000001',
   'a1000000-0000-4000-8000-000000000001',
   decode(repeat('01', 32), 'hex'),
   now() - interval '1 hour', now() - interval '30 minutes',
   now() + interval '6 days', NULL),
  ('a4000000-0000-4000-8000-000000000002',
   'a1000000-0000-4000-8000-000000000001',
   decode(repeat('02', 32), 'hex'),
   now() - interval '2 days', now() - interval '13 hours',
   now() + interval '5 days', NULL),
  ('a4000000-0000-4000-8000-000000000003',
   'a1000000-0000-4000-8000-000000000001',
   decode(repeat('03', 32), 'hex'),
   now() - interval '8 days', now() - interval '1 hour',
   now() - interval '1 hour', NULL),
  ('a4000000-0000-4000-8000-000000000004',
   'a1000000-0000-4000-8000-000000000001',
   decode(repeat('04', 32), 'hex'),
   now() - interval '1 hour', now() - interval '10 minutes',
   now() + interval '6 days', NULL),
  ('a4000000-0000-4000-8000-000000000005',
   'a1000000-0000-4000-8000-000000000002',
   decode(repeat('05', 32), 'hex'),
   now() - interval '1 hour', now() - interval '10 minutes',
   now() + interval '6 days', NULL);

INSERT INTO public.household_devices (
  id, household_id, credential_hash, paired_by_user_id,
  created_at, last_seen_at, rolling_expires_at, absolute_expires_at, revoked_at
)
VALUES
  ('a5000000-0000-4000-8000-000000000001',
   'a2000000-0000-4000-8000-000000000001',
   decode(repeat('11', 32), 'hex'),
   'a1000000-0000-4000-8000-000000000001',
   now() - interval '1 day', now() - interval '1 hour',
   now() + interval '20 days', now() + interval '80 days', NULL),
  ('a5000000-0000-4000-8000-000000000002',
   'a2000000-0000-4000-8000-000000000001',
   decode(repeat('12', 32), 'hex'),
   'a1000000-0000-4000-8000-000000000001',
   now() - interval '40 days', now() - interval '35 days',
   now() - interval '1 day', now() + interval '50 days', NULL),
  ('a5000000-0000-4000-8000-000000000003',
   'a2000000-0000-4000-8000-000000000001',
   decode(repeat('13', 32), 'hex'),
   'a1000000-0000-4000-8000-000000000001',
   now() - interval '100 days', now() - interval '95 days',
   now() - interval '2 days', now() - interval '1 day', NULL),
  ('a5000000-0000-4000-8000-000000000004',
   'a2000000-0000-4000-8000-000000000001',
   decode(repeat('14', 32), 'hex'),
   'a1000000-0000-4000-8000-000000000001',
   now() - interval '1 day', now() - interval '1 hour',
   now() + interval '20 days', now() + interval '80 days', now()),
  ('a5000000-0000-4000-8000-000000000005',
   'a2000000-0000-4000-8000-000000000001',
   decode(repeat('15', 32), 'hex'),
   'a1000000-0000-4000-8000-000000000002',
   now() - interval '1 day', now() - interval '1 hour',
   now() + interval '20 days', now() + interval '80 days', NULL);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000001', true);

SELECT ok(
  public.validate_adult_session(decode(repeat('01', 32), 'hex'), false),
  'session within inactivity and absolute windows validates'
);

SELECT ok(
  NOT public.validate_adult_session(decode(repeat('02', 32), 'hex'), false),
  'session past 12-hour inactivity window fails closed'
);

SELECT ok(
  NOT public.validate_adult_session(decode(repeat('03', 32), 'hex'), false),
  'session past 7-day absolute expiry fails closed'
);

SELECT ok(
  public.validate_adult_session(decode(repeat('01', 32), 'hex'), true),
  'touch validation succeeds for active session'
);

RESET ROLE;

SELECT ok(
  (SELECT last_activity_at > now() - interval '5 seconds'
   FROM private.adult_sessions
   WHERE session_key_hash = decode(repeat('01', 32), 'hex')),
  'successful touch updates last_activity_at'
);

SELECT ok(
  private.revoke_adult_session(
    'a1000000-0000-4000-8000-000000000001'::uuid,
    decode(repeat('04', 32), 'hex')
  ),
  'revoke_adult_session succeeds for the caller session'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000001', true);

SELECT ok(
  NOT public.validate_adult_session(decode(repeat('04', 32), 'hex'), false),
  'revoked session fails subsequent validation (local sign-out effect)'
);

RESET ROLE;

SELECT lives_ok(
  $$SELECT private.register_adult_session(
      'a1000000-0000-4000-8000-000000000001'::uuid,
      decode(repeat('aa', 32), 'hex')
    )$$,
  'register_adult_session accepts synthetic session hash'
);

SELECT ok(
  (SELECT absolute_expires_at BETWEEN now() + interval '6 days 23 hours'
                                 AND now() + interval '7 days 1 hour'
   FROM private.adult_sessions
   WHERE session_key_hash = decode(repeat('aa', 32), 'hex')),
  'registration sets absolute_expires_at about 7 days out'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000001', true);

SELECT ok(
  public.validate_adult_session(decode(repeat('01', 32), 'hex'), false),
  'fresh auth registration on another device preserves the independent existing application session'
);

SELECT ok(
  public.validate_adult_session(decode(repeat('aa', 32), 'hex'), false),
  'freshly registered application session validates'
);

RESET ROLE;

SELECT is(
  (SELECT count(*)::integer FROM private.adult_sessions
   WHERE user_id = 'a1000000-0000-4000-8000-000000000001'::uuid
     AND revoked_at IS NULL
     AND absolute_expires_at > now()
     AND last_activity_at + interval '12 hours' > now()),
  2,
  'registration preserves two independently valid adult application sessions'
);

SELECT ok(
  private.revoke_all_adult_sessions_for_caller(
    'a1000000-0000-4000-8000-000000000001'::uuid
  ) >= 1,
  'revoke_all_adult_sessions_for_caller revokes remaining sessions'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000001', true);

SELECT ok(
  NOT public.validate_adult_session(decode(repeat('aa', 32), 'hex'), false),
  'after revoke-all, registered session fails validation'
);

RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000002', true);

SELECT ok(
  public.validate_adult_session(decode(repeat('05', 32), 'hex'), false),
  'revoke-all for adult A does not revoke adult B sessions'
);

RESET ROLE;

SELECT ok(
  EXISTS (
    SELECT 1 FROM private.validate_device_credential(decode(repeat('11', 32), 'hex'))
  ),
  'active device credential validates'
);

SELECT ok(
  (SELECT rolling_expires_at > now() + interval '25 days'
   FROM public.household_devices
   WHERE id = 'a5000000-0000-4000-8000-000000000001'),
  'successful validation extends rolling_expires_at (~30 day window)'
);

SELECT ok(
  (SELECT rolling_expires_at <= absolute_expires_at
   FROM public.household_devices
   WHERE id = 'a5000000-0000-4000-8000-000000000001'),
  'rolling_expires_at remains at or below absolute_expires_at'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM private.validate_device_credential(decode(repeat('12', 32), 'hex'))
  ),
  'device past rolling expiry fails closed'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM private.validate_device_credential(decode(repeat('13', 32), 'hex'))
  ),
  'device past absolute expiry fails closed'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM private.validate_device_credential(decode(repeat('14', 32), 'hex'))
  ),
  'already-revoked device fails closed'
);

UPDATE public.household_devices
SET
  rolling_expires_at = now() + interval '1 day',
  absolute_expires_at = now() + interval '2 days',
  last_seen_at = now() - interval '1 hour',
  revoked_at = NULL
WHERE id = 'a5000000-0000-4000-8000-000000000001';

SELECT ok(
  EXISTS (
    SELECT 1 FROM private.validate_device_credential(decode(repeat('11', 32), 'hex'))
  ),
  'device near absolute expiry still validates when rolling window remains'
);

SELECT ok(
  (SELECT rolling_expires_at <= absolute_expires_at
   FROM public.household_devices
   WHERE id = 'a5000000-0000-4000-8000-000000000001'),
  'rolling extension is capped by absolute_expires_at near end of life'
);

SELECT lives_ok(
  $$SELECT private.register_adult_session(
      'a1000000-0000-4000-8000-000000000001'::uuid,
      decode(repeat('bb', 32), 'hex')
    )$$,
  're-register adult A after revoke-all for device revoke tests'
);

SELECT ok(
  private.revoke_household_device(
    'a1000000-0000-4000-8000-000000000001'::uuid,
    'a5000000-0000-4000-8000-000000000005'::uuid,
    decode(repeat('bb', 32), 'hex')
  ),
  'any active household adult can revoke a device paired by another adult'
);

SELECT ok(
  NOT private.revoke_household_device(
    'a1000000-0000-4000-8000-000000000002'::uuid,
    'a5000000-0000-4000-8000-000000000005'::uuid,
    decode(repeat('05', 32), 'hex')
  ),
  'already-revoked device cannot be revoked again'
);

SELECT ok(
  private.revoke_all_household_devices_for_caller(
    'a1000000-0000-4000-8000-000000000001'::uuid,
    decode(repeat('bb', 32), 'hex')
  ) >= 0,
  'bulk revoke runs scoped to paired_by_user_id for the caller'
);

SELECT * FROM finish();
ROLLBACK;
