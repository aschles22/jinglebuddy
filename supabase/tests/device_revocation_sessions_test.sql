-- Revoking a device ends only the adult sessions bound to it.
-- Synthetic fixtures only. Transaction rolled back.
BEGIN;
SELECT plan(3);

INSERT INTO auth.users (id, aud, role, email)
VALUES ('b1000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'revoke@example.invalid');
INSERT INTO public.households (id, time_zone)
VALUES ('b2000000-0000-4000-8000-000000000001', 'America/New_York');
INSERT INTO public.household_devices (id, household_id, credential_hash, rolling_expires_at, absolute_expires_at)
VALUES
  ('b5000000-0000-4000-8000-000000000001', 'b2000000-0000-4000-8000-000000000001',
   decode(repeat('b1', 32), 'hex'), now() + interval '1 day', now() + interval '2 days'),
  ('b5000000-0000-4000-8000-000000000002', 'b2000000-0000-4000-8000-000000000001',
   decode(repeat('b2', 32), 'hex'), now() + interval '1 day', now() + interval '2 days');
INSERT INTO private.adult_sessions (user_id, session_key_hash, absolute_expires_at, device_id)
VALUES
  ('b1000000-0000-4000-8000-000000000001', decode(repeat('c1', 32), 'hex'), now() + interval '1 day',
   'b5000000-0000-4000-8000-000000000001'),
  ('b1000000-0000-4000-8000-000000000001', decode(repeat('c2', 32), 'hex'), now() + interval '1 day',
   'b5000000-0000-4000-8000-000000000002'),
  ('b1000000-0000-4000-8000-000000000001', decode(repeat('c3', 32), 'hex'), now() + interval '1 day', NULL);

UPDATE public.household_devices SET revoked_at = now()
WHERE id = 'b5000000-0000-4000-8000-000000000001';

SELECT ok((SELECT revoked_at IS NOT NULL FROM private.adult_sessions
  WHERE session_key_hash = decode(repeat('c1', 32), 'hex')), 'the revoked device session ends');
SELECT ok((SELECT revoked_at IS NULL FROM private.adult_sessions
  WHERE session_key_hash = decode(repeat('c2', 32), 'hex')), 'another device session remains');
SELECT ok((SELECT revoked_at IS NULL FROM private.adult_sessions
  WHERE session_key_hash = decode(repeat('c3', 32), 'hex')), 'an unbound session remains');

SELECT * FROM finish();
ROLLBACK;
