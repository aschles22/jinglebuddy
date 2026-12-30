-- Issue #119: multi-session and trusted-device parent PIN recovery security tests.
-- Synthetic fixtures only; transaction is rolled back.
BEGIN;

SELECT plan(23);

INSERT INTO auth.users (id, aud, role, email)
VALUES
  ('c1000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'recovery-parent@example.invalid'),
  ('c1000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'other-parent@example.invalid');

INSERT INTO public.households (id, time_zone)
VALUES
  ('c2000000-0000-4000-8000-000000000001', 'America/New_York'),
  ('c2000000-0000-4000-8000-000000000002', 'America/Chicago');

INSERT INTO public.household_members (id, household_id, user_id, status, revoked_at)
VALUES
  ('c3000000-0000-4000-8000-000000000001',
   'c2000000-0000-4000-8000-000000000001',
   'c1000000-0000-4000-8000-000000000001', 'active', NULL),
  ('c3000000-0000-4000-8000-000000000002',
   'c2000000-0000-4000-8000-000000000001',
   'c1000000-0000-4000-8000-000000000002', 'active', NULL),
  ('c3000000-0000-4000-8000-000000000003',
   'c2000000-0000-4000-8000-000000000002',
   'c1000000-0000-4000-8000-000000000001', 'active', NULL);

INSERT INTO public.household_devices (
  id, household_id, credential_hash, paired_by_user_id,
  created_at, last_seen_at, rolling_expires_at, absolute_expires_at, revoked_at, intended_mode, display_name
)
VALUES
  ('c4000000-0000-4000-8000-000000000001',
   'c2000000-0000-4000-8000-000000000001', decode(repeat('41',32),'hex'),
   'c1000000-0000-4000-8000-000000000001', now(), now(),
   now() + interval '20 days', now() + interval '80 days', NULL, 'parent', 'Requesting device'),
  ('c4000000-0000-4000-8000-000000000002',
   'c2000000-0000-4000-8000-000000000001', decode(repeat('42',32),'hex'),
   'c1000000-0000-4000-8000-000000000001', now(), now(),
   now() + interval '20 days', now() + interval '80 days', NULL, 'parent', 'Approving device'),
  ('c4000000-0000-4000-8000-000000000003',
   'c2000000-0000-4000-8000-000000000001', decode(repeat('43',32),'hex'),
   'c1000000-0000-4000-8000-000000000002', now(), now(),
   now() + interval '20 days', now() + interval '80 days', NULL, 'parent', 'Other parent device'),
  ('c4000000-0000-4000-8000-000000000004',
   'c2000000-0000-4000-8000-000000000001', decode(repeat('44',32),'hex'),
   'c1000000-0000-4000-8000-000000000001', now(), now(),
   now() + interval '20 days', now() + interval '80 days', NULL, 'kid', 'Kid device'),
  ('c4000000-0000-4000-8000-000000000005',
   'c2000000-0000-4000-8000-000000000002', decode(repeat('45',32),'hex'),
   'c1000000-0000-4000-8000-000000000001', now(), now(),
   now() + interval '20 days', now() + interval '80 days', NULL, 'parent', 'Other household device');

INSERT INTO private.adult_sessions (
  id, user_id, session_key_hash, created_at, last_activity_at, absolute_expires_at, revoked_at
)
VALUES
  ('c5000000-0000-4000-8000-000000000001',
   'c1000000-0000-4000-8000-000000000001', decode(repeat('51',32),'hex'),
   now() - interval '1 hour', now(), now() + interval '6 days', NULL),
  ('c5000000-0000-4000-8000-000000000002',
   'c1000000-0000-4000-8000-000000000001', decode(repeat('52',32),'hex'),
   now(), now(), now() + interval '7 days', NULL),
  ('c5000000-0000-4000-8000-000000000003',
   'c1000000-0000-4000-8000-000000000002', decode(repeat('53',32),'hex'),
   now(), now(), now() + interval '7 days', NULL),
  ('c5000000-0000-4000-8000-000000000004',
   'c1000000-0000-4000-8000-000000000001', decode(repeat('54',32),'hex'),
   now(), now(), now() + interval '7 days', NULL);

INSERT INTO private.parent_pins(user_id, password_hash, version)
VALUES (
  'c1000000-0000-4000-8000-000000000001',
  'scrypt$1$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
  1
);

INSERT INTO private.parent_step_up_authorizations(
  token_hash, user_id, household_id, device_id, session_key_hash, pin_version, expires_at
)
VALUES (
  decode(repeat('61',32),'hex'),
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'), 1, now() + interval '5 minutes'
);

SELECT ok(
  NOT has_table_privilege('authenticated', 'private.parent_pin_recovery_requests', 'SELECT')
  AND NOT has_table_privilege('service_role', 'private.parent_pin_recovery_requests', 'SELECT')
  AND NOT has_table_privilege('authenticated', 'private.parent_pin_recovery_rate_limits', 'SELECT')
  AND NOT has_table_privilege('service_role', 'private.parent_pin_recovery_audit_events', 'SELECT')
  AND NOT has_table_privilege('service_role', 'private.parent_pin_recovery_account_rate_limits', 'SELECT'),
  'recovery tables are not directly readable by client or service roles'
);

SELECT ok(
  has_function_privilege('service_role', 'public.create_parent_pin_recovery_request(uuid,uuid,uuid,bytea,bytea)', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.list_parent_pin_recovery_requests(uuid,uuid,uuid,bytea)', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.list_parent_pin_recovery_notifications(uuid,uuid,uuid,bytea)', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.approve_parent_pin_recovery_request(uuid,uuid,uuid,bytea,uuid)', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.complete_parent_pin_recovery(uuid,uuid,uuid,bytea,bytea,text)', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.cancel_parent_pin_recovery_request(uuid,uuid,uuid,bytea,bytea)', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.bind_adult_session_to_parent_device(uuid,bytea,uuid,uuid)', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.validate_parent_device_credential_server(bytea)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.complete_parent_pin_recovery(uuid,uuid,uuid,bytea,bytea,text)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.approve_parent_pin_recovery_request(uuid,uuid,uuid,bytea,uuid)', 'EXECUTE'),
  'recovery RPCs are service-role-only'
);

SELECT public.bind_adult_session_to_parent_device(
  'c1000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001'
);
SELECT public.bind_adult_session_to_parent_device(
  'c1000000-0000-4000-8000-000000000001',
  decode(repeat('52',32),'hex'),
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002'
);
SELECT public.bind_adult_session_to_parent_device(
  'c1000000-0000-4000-8000-000000000002',
  decode(repeat('53',32),'hex'),
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000003'
);
SELECT public.bind_adult_session_to_parent_device(
  'c1000000-0000-4000-8000-000000000001',
  decode(repeat('54',32),'hex'),
  'c2000000-0000-4000-8000-000000000002',
  'c4000000-0000-4000-8000-000000000005'
);

SELECT ok(
  NOT public.bind_adult_session_to_parent_device(
    'c1000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002'
  ),
  'one adult session cannot be rebound from its original device to a second device'
);

SELECT ok(
  (SELECT allowed FROM public.reserve_parent_pin_recovery_completion_attempt(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex')
  )),
  'first recovery completion attempt is reserved'
);

SELECT public.reserve_parent_pin_recovery_completion_attempt(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex')
) FROM generate_series(1,9);

SELECT ok(
  NOT (SELECT allowed FROM public.reserve_parent_pin_recovery_completion_attempt(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex')
  )),
  'completion reservation throttles attempts after ten per five-minute window'
);

SELECT is(
  (SELECT count(*)::integer FROM public.validate_parent_device_credential_server(decode(repeat('44',32),'hex'))),
  0,
  'Kid Mode device credential cannot establish parent recovery context'
);

SELECT lives_ok(
  $$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex')
  )$$,
  'valid requester creates a short-lived recovery request'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_requests(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex')
  )),
  1,
  'same adult sees the request from a different paired device'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_requests(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex')
  )),
  0,
  'requesting device cannot approve its own recovery request'
);

SELECT ok(
  NOT public.approve_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    (SELECT id FROM private.parent_pin_recovery_requests WHERE token_hash = decode(repeat('71',32),'hex'))
  ),
  'same-device approval is rejected'
);

SELECT ok(
  NOT public.approve_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex'),
    (SELECT id FROM private.parent_pin_recovery_requests WHERE token_hash = decode(repeat('71',32),'hex'))
  ),
  'different parent cannot approve another adult account recovery'
);

SELECT ok(
  NOT public.approve_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('51',32),'hex'),
    (SELECT id FROM private.parent_pin_recovery_requests WHERE token_hash = decode(repeat('71',32),'hex'))
  ),
  'requester session cannot be replayed as the approving device session'
);

SELECT ok(
  NOT public.approve_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000002',
    'c4000000-0000-4000-8000-000000000005',
    decode(repeat('54',32),'hex'),
    (SELECT id FROM private.parent_pin_recovery_requests WHERE token_hash = decode(repeat('71',32),'hex'))
  ),
  'approval cannot cross household boundaries'
);

SELECT ok(
  public.approve_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    (SELECT id FROM private.parent_pin_recovery_requests WHERE token_hash = decode(repeat('71',32),'hex'))
  ),
  'fresh same-adult session on a different paired device approves once'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',22) || '
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',86)
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('C',22) || '
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',22) || '
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',86)
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('C',86)
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',22) || '
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',86)
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('D',22) || ''
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',22) || '
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',86)
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('C',22) || '
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',22) || '
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',86)
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('C',86)
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',22) || '
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',86)
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('D',86)'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',22) || '
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',86)
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('C',22) || '
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',22) || '
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',86)
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('C',86)
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',22) || '
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',86)
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('E',22) || ''
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',22) || '
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',86)
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('C',22) || '
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',22) || '
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',86)
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('C',86)
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',22) || '
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',86)
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('D',22) || ''
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',22) || '
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',86)
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('C',22) || '
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',22) || '
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',86)
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('C',86)
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',22) || '
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',86)
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('D',86)'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',22) || '
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',86)
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('C',22) || '
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',22) || '
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',86)
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('C',86)
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',22) || '
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',86)
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('E',86)'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',22) || '
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',86)
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('C',22) || '
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',22) || '
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',86)
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('C',86)
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',22) || '
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',86)
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('D',22) || ''
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',22) || '
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',86)
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('C',22) || '
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',22) || '
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',86)
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('C',86)
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',22) || '
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',86)
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('D',86)'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',22) || '
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',86)
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('C',22) || '
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',22) || '
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',86)
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('C',86)
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',22) || '
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
 || repeat('B',86)
  ),
  2,
  'requesting device completes recovery and PIN version increments'
);

SELECT ok(
  (SELECT revoked_at IS NOT NULL FROM private.parent_step_up_authorizations
   WHERE token_hash = decode(repeat('61',32),'hex')),
  'PIN replacement revokes all prior step-up authorizations'
);

SELECT ok(
  (SELECT completed_at IS NOT NULL FROM private.parent_pin_recovery_requests
   WHERE token_hash = decode(repeat('71',32),'hex')),
  'recovery request is consumed after completion'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'),
  5,
  'request, rejected approval, approval, and completion are audited without secrets'
);

SELECT is(
  (SELECT count(*)::integer FROM public.list_parent_pin_recovery_notifications(
    'c1000000-0000-4000-8000-000000000002',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000003',
    decode(repeat('53',32),'hex')
  )),
  5,
  'another active household adult can poll non-secret recovery notifications'
);

SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('72',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('73',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('74',32),'hex')
);
SELECT * FROM public.create_parent_pin_recovery_request(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000002',
  decode(repeat('52',32),'hex'),
  decode(repeat('75',32),'hex')
);

SELECT throws_ok(
  $sql$SELECT * FROM public.create_parent_pin_recovery_request(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000002',
    decode(repeat('52',32),'hex'),
    decode(repeat('76',32),'hex')
  )$sql$,
  '54000',
  'Parent PIN recovery account rate limit exceeded',
  'account-wide request limit applies across multiple trusted devices'
);

SELECT is(
  public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$CCCCCCCCCCCCCCCCCCCCCC$CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC'
  ),
  0,
  'recovery token cannot be replayed and failed completion is recorded'
);

SELECT is(
  (SELECT count(*)::integer FROM private.parent_pin_recovery_audit_events
   WHERE user_id = 'c1000000-0000-4000-8000-000000000001'
     AND event_type = 'completion_rejected'),
  1,
  'replayed recovery completion is audited'
);

SELECT public.complete_parent_pin_recovery(
  'c1000000-0000-4000-8000-000000000001',
  'c2000000-0000-4000-8000-000000000001',
  'c4000000-0000-4000-8000-000000000001',
  decode(repeat('51',32),'hex'),
  decode(repeat('71',32),'hex'),
  'scrypt$1$16384$8$1$DDDDDDDDDDDDDDDDDDDDDD$DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD'
) FROM generate_series(1,7);

SELECT throws_ok(
  $sql$SELECT public.complete_parent_pin_recovery(
    'c1000000-0000-4000-8000-000000000001',
    'c2000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    decode(repeat('51',32),'hex'),
    decode(repeat('71',32),'hex'),
    'scrypt$1$16384$8$1$EEEEEEEEEEEEEEEEEEEEEE$EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'
  )$sql$,
  '54000',
  'Parent PIN recovery attempt rate limit exceeded',
  'repeated failed completion attempts trigger a temporary lockout'
);

SELECT * FROM finish();
ROLLBACK;
