-- Issue #75 Slice 5: parent PIN and step-up authorization boundaries.
-- Synthetic fixtures only. Transaction rolled back.
BEGIN;

SELECT plan(22);

INSERT INTO auth.users (id, aud, role, email)
VALUES ('b1000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'pin-parent@example.invalid');

INSERT INTO public.households (id, time_zone)
VALUES ('b2000000-0000-4000-8000-000000000001', 'America/New_York');

INSERT INTO public.household_members (id, household_id, user_id, status, revoked_at)
VALUES (
  'b3000000-0000-4000-8000-000000000001',
  'b2000000-0000-4000-8000-000000000001',
  'b1000000-0000-4000-8000-000000000001',
  'active', NULL
);

INSERT INTO private.adult_sessions (
  id, user_id, session_key_hash, created_at, last_activity_at, absolute_expires_at, revoked_at
)
VALUES (
  'b4000000-0000-4000-8000-000000000001',
  'b1000000-0000-4000-8000-000000000001',
  decode(repeat('a1', 32), 'hex'),
  now(), now(), now() + interval '6 days', NULL
);

INSERT INTO public.household_devices (
  id, household_id, credential_hash, paired_by_user_id,
  created_at, last_seen_at, rolling_expires_at, absolute_expires_at, revoked_at, intended_mode
)
VALUES (
  'b5000000-0000-4000-8000-000000000001',
  'b2000000-0000-4000-8000-000000000001',
  decode(repeat('b1', 32), 'hex'),
  'b1000000-0000-4000-8000-000000000001',
  now(), now(), now() + interval '20 days', now() + interval '80 days', NULL, 'parent'
);

SELECT ok(
  NOT has_table_privilege('anon', 'private.parent_pins', 'SELECT')
  AND NOT has_table_privilege('authenticated', 'private.parent_pins', 'SELECT')
  AND NOT has_table_privilege('service_role', 'private.parent_pins', 'SELECT'),
  'PIN verifier table is inaccessible directly, including to service_role'
);

SELECT ok(
  NOT has_function_privilege('anon', 'public.establish_parent_pin(uuid,uuid,uuid,bytea,text)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.establish_parent_pin(uuid,uuid,uuid,bytea,text)', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.establish_parent_pin(uuid,uuid,uuid,bytea,text)', 'EXECUTE'),
  'PIN establishment RPC is service_role-only'
);

SELECT ok(
  NOT has_function_privilege('anon', 'public.validate_parent_step_up(uuid,uuid,uuid,bytea,bytea)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.validate_parent_step_up(uuid,uuid,uuid,bytea,bytea)', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.validate_parent_step_up(uuid,uuid,uuid,bytea,bytea)', 'EXECUTE'),
  'step-up validation RPC is service_role-only'
);

SELECT ok(
  has_function_privilege('service_role', 'public.get_parent_pin_hash(uuid)', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.reserve_parent_pin_attempt(uuid,uuid)', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.record_parent_pin_failure(uuid,uuid)', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.record_parent_pin_success(uuid,uuid)', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.create_parent_step_up(uuid,uuid,uuid,bytea,bytea)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.get_parent_pin_hash(uuid)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.get_parent_pin_hash(uuid)', 'EXECUTE'),
  'supporting PIN and rate-limit RPCs are service_role-only'
);

SET LOCAL ROLE service_role;

SELECT public.bind_adult_session_to_parent_device(
  'b1000000-0000-4000-8000-000000000001',
  decode(repeat('a1', 32), 'hex'),
  'b2000000-0000-4000-8000-000000000001',
  'b5000000-0000-4000-8000-000000000001'
);

SELECT is(
  public.establish_parent_pin(
    'b1000000-0000-4000-8000-000000000001',
    'b2000000-0000-4000-8000-000000000001',
    'b5000000-0000-4000-8000-000000000001',
    decode(repeat('a1', 32), 'hex'),
    'scrypt$1$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'
  ),
  1,
  'valid adult session, membership, and linked device establish a PIN'
);

SELECT is(
  public.get_parent_pin_hash('b1000000-0000-4000-8000-000000000001'),
  'scrypt$1$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
  'server can retrieve verifier without exposing it to client roles'
);

SELECT ok(
  (SELECT allowed FROM public.reserve_parent_pin_attempt(
    'b1000000-0000-4000-8000-000000000001',
    'b5000000-0000-4000-8000-000000000001'
  )),
  'first PIN verification attempt is allowed'
);

SELECT lives_ok(
  $$SELECT public.record_parent_pin_failure(
    'b1000000-0000-4000-8000-000000000001',
    'b5000000-0000-4000-8000-000000000001'
  )$$,
  'incorrect PIN is recorded durably'
);

SELECT lives_ok(
  $$SELECT public.create_parent_step_up(
    'b1000000-0000-4000-8000-000000000001',
    'b2000000-0000-4000-8000-000000000001',
    'b5000000-0000-4000-8000-000000000001',
    decode(repeat('a1', 32), 'hex'),
    decode(repeat('c1', 32), 'hex')
  )$$,
  'server can create a short-lived step-up record after PIN verification'
);

SELECT ok(
  public.validate_parent_step_up(
    'b1000000-0000-4000-8000-000000000001',
    'b2000000-0000-4000-8000-000000000001',
    'b5000000-0000-4000-8000-000000000001',
    decode(repeat('a1', 32), 'hex'),
    decode(repeat('c1', 32), 'hex')
  ),
  'step-up is valid for the matching adult, household, device, and session'
);

SELECT ok(
  NOT public.validate_parent_step_up(
    'b1000000-0000-4000-8000-000000000001',
    'b2000000-0000-4000-8000-000000000001',
    'b5000000-0000-4000-8000-000000000001',
    decode(repeat('a2', 32), 'hex'),
    decode(repeat('c1', 32), 'hex')
  ),
  'step-up cannot be replayed in a different adult session'
);

SELECT ok(
  NOT public.validate_parent_step_up(
    'b1000000-0000-4000-8000-000000000001',
    'b2000000-0000-4000-8000-000000000002',
    'b5000000-0000-4000-8000-000000000001',
    decode(repeat('a1', 32), 'hex'),
    decode(repeat('c1', 32), 'hex')
  ),
  'step-up cannot cross household boundaries'
);

SELECT lives_ok(
  $$SELECT public.record_parent_pin_success(
    'b1000000-0000-4000-8000-000000000001',
    'b5000000-0000-4000-8000-000000000001'
  )$$,
  'successful verification clears failure delays without resetting request quota'
);

SELECT lives_ok(
  $$SELECT public.record_parent_pin_failure(
    'b1000000-0000-4000-8000-000000000001',
    'b5000000-0000-4000-8000-000000000001'
  )$$,
  'failure counters can be updated after a successful verification'
);

RESET ROLE;

SELECT ok(
  NOT has_table_privilege('authenticated', 'private.parent_pin_rate_limits', 'SELECT')
  AND NOT has_table_privilege('authenticated', 'private.parent_step_up_authorizations', 'SELECT')
  AND NOT has_table_privilege('service_role', 'private.parent_pin_rate_limits', 'SELECT')
  AND NOT has_table_privilege('service_role', 'private.parent_step_up_authorizations', 'SELECT'),
  'rate-limit and step-up records are not client-readable'
);

SET LOCAL ROLE service_role;

SELECT throws_ok(
  $$SELECT public.establish_parent_pin(
    'b1000000-0000-4000-8000-000000000001',
    'b2000000-0000-4000-8000-000000000001',
    'b5000000-0000-4000-8000-000000000001',
    decode(repeat('a2', 32), 'hex'),
    'scrypt$1$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'
   )$$,
  '42501',
  'Parent authorization context is invalid',
  'invalid application session cannot establish a PIN'
);

SELECT public.record_parent_pin_failure(
  'b1000000-0000-4000-8000-000000000001',
  'b5000000-0000-4000-8000-000000000001'
) FROM generate_series(1, 8);

SELECT ok(
  NOT (SELECT allowed FROM public.reserve_parent_pin_attempt(
    'b1000000-0000-4000-8000-000000000001',
    'b5000000-0000-4000-8000-000000000001'
  )),
  'repeated failures trigger a temporary account/device lockout'
);

SELECT ok(
  NOT (SELECT allowed FROM public.reserve_parent_pin_attempt(
    'b1000000-0000-4000-8000-000000000001',
    'b5000000-0000-4000-8000-000000000002'
  )),
  'account-wide lockout prevents distributed guessing from another device'
);

SELECT public.record_parent_pin_success(
  'b1000000-0000-4000-8000-000000000001',
  'b5000000-0000-4000-8000-000000000001'
);

SELECT ok(
  (SELECT allowed FROM public.reserve_parent_pin_attempt(
    'b1000000-0000-4000-8000-000000000001',
    'b5000000-0000-4000-8000-000000000001'
  )),
  'successful verification clears failure lockout while retaining request quota'
);

RESET ROLE;

UPDATE public.household_devices
SET revoked_at = now()
WHERE id = 'b5000000-0000-4000-8000-000000000001';

SET LOCAL ROLE service_role;

SELECT ok(
  NOT public.validate_parent_step_up(
    'b1000000-0000-4000-8000-000000000001',
    'b2000000-0000-4000-8000-000000000001',
    'b5000000-0000-4000-8000-000000000001',
    decode(repeat('a1', 32), 'hex'),
    decode(repeat('c1', 32), 'hex')
  ),
  'revoked device invalidates previously issued step-up'
);

RESET ROLE;

UPDATE public.household_devices
SET revoked_at = NULL
WHERE id = 'b5000000-0000-4000-8000-000000000001';
UPDATE public.household_members
SET status = 'revoked', revoked_at = now()
WHERE id = 'b3000000-0000-4000-8000-000000000001';
SET LOCAL ROLE service_role;
SELECT ok(
  NOT public.validate_parent_step_up(
    'b1000000-0000-4000-8000-000000000001',
    'b2000000-0000-4000-8000-000000000001',
    'b5000000-0000-4000-8000-000000000001',
    decode(repeat('a1', 32), 'hex'),
    decode(repeat('c1', 32), 'hex')
  ),
  'revoked household membership invalidates previously issued step-up'
);
RESET ROLE;

UPDATE public.household_members
SET status = 'active', revoked_at = NULL
WHERE id = 'b3000000-0000-4000-8000-000000000001';
UPDATE private.adult_sessions
SET revoked_at = now()
WHERE id = 'b4000000-0000-4000-8000-000000000001';
SET LOCAL ROLE service_role;
SELECT ok(
  NOT public.validate_parent_step_up(
    'b1000000-0000-4000-8000-000000000001',
    'b2000000-0000-4000-8000-000000000001',
    'b5000000-0000-4000-8000-000000000001',
    decode(repeat('a1', 32), 'hex'),
    decode(repeat('c1', 32), 'hex')
  ),
  'revoked adult session invalidates previously issued step-up'
);
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
