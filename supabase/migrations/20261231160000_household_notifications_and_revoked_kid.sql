-- Household security events, in-app notifications, and revoked Kid Mode inspection.
-- Local/synthetic only. No hosted changes.

CREATE TABLE private.household_security_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  device_id uuid,
  event_type text NOT NULL,
  summary text NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT household_security_events_type_check CHECK (
    event_type IN (
      'pairing_requested',
      'pairing_approved',
      'device_paired',
      'device_revoked',
      'pin_recovery_requested',
      'pin_recovery_approved',
      'pin_recovery_completed'
    )
  ),
  CONSTRAINT household_security_events_summary_length CHECK (char_length(summary) BETWEEN 1 AND 240)
);

CREATE INDEX household_security_events_household_idx
  ON private.household_security_events (household_id, occurred_at DESC);

REVOKE ALL ON TABLE private.household_security_events
  FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE private.household_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES private.household_security_events(id) ON DELETE CASCADE,
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  recipient_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (event_id, recipient_user_id)
);

CREATE INDEX household_notifications_recipient_idx
  ON private.household_notifications (recipient_user_id, household_id, created_at DESC);

REVOKE ALL ON TABLE private.household_notifications
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.record_household_security_event(
  p_household_id uuid,
  p_actor_user_id uuid,
  p_device_id uuid,
  p_event_type text,
  p_summary text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  event_id uuid;
BEGIN
  IF p_household_id IS NULL OR p_event_type IS NULL OR p_summary IS NULL THEN
    RETURN NULL;
  END IF;

  INSERT INTO private.household_security_events(
    household_id, actor_user_id, device_id, event_type, summary
  ) VALUES (
    p_household_id, p_actor_user_id, p_device_id, p_event_type, left(p_summary, 240)
  )
  RETURNING id INTO event_id;

  INSERT INTO private.household_notifications(event_id, household_id, recipient_user_id)
  SELECT event_id, p_household_id, m.user_id
  FROM public.household_members AS m
  WHERE m.household_id = p_household_id AND m.status = 'active';

  RETURN event_id;
END;
$$;

REVOKE ALL ON FUNCTION private.record_household_security_event(uuid, uuid, uuid, text, text)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.record_household_security_event(
  p_household_id uuid,
  p_actor_user_id uuid,
  p_device_id uuid,
  p_event_type text,
  p_summary text
)
RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog, private
AS $$
  SELECT private.record_household_security_event(
    p_household_id, p_actor_user_id, p_device_id, p_event_type, p_summary
  );
$$;

REVOKE ALL ON FUNCTION public.record_household_security_event(uuid, uuid, uuid, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_household_security_event(uuid, uuid, uuid, text, text)
  TO service_role;

CREATE OR REPLACE FUNCTION private.list_household_notifications(
  p_user_id uuid,
  p_household_id uuid
)
RETURNS TABLE (
  notification_id uuid,
  event_type text,
  summary text,
  occurred_at timestamptz,
  read_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
BEGIN
  IF p_user_id IS NULL OR p_household_id IS NULL THEN
    RETURN;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.household_members AS m
    WHERE m.household_id = p_household_id AND m.user_id = p_user_id AND m.status = 'active'
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT n.id, e.event_type, e.summary, e.occurred_at, n.read_at
  FROM private.household_notifications AS n
  JOIN private.household_security_events AS e ON e.id = n.event_id
  WHERE n.recipient_user_id = p_user_id AND n.household_id = p_household_id
  ORDER BY e.occurred_at DESC
  LIMIT 50;
END;
$$;

REVOKE ALL ON FUNCTION private.list_household_notifications(uuid, uuid)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.list_household_notifications(
  p_user_id uuid,
  p_household_id uuid
)
RETURNS TABLE (
  notification_id uuid,
  event_type text,
  summary text,
  occurred_at timestamptz,
  read_at timestamptz
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog, private
AS $$
  SELECT * FROM private.list_household_notifications(p_user_id, p_household_id);
$$;

REVOKE ALL ON FUNCTION public.list_household_notifications(uuid, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_household_notifications(uuid, uuid)
  TO service_role;

CREATE OR REPLACE FUNCTION private.mark_household_notification_read(
  p_user_id uuid,
  p_household_id uuid,
  p_notification_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  updated integer;
BEGIN
  IF p_user_id IS NULL OR p_household_id IS NULL OR p_notification_id IS NULL THEN
    RETURN false;
  END IF;

  UPDATE private.household_notifications AS n
  SET read_at = coalesce(n.read_at, now())
  WHERE n.id = p_notification_id
    AND n.recipient_user_id = p_user_id
    AND n.household_id = p_household_id;
  GET DIAGNOSTICS updated = ROW_COUNT;
  RETURN updated > 0;
END;
$$;

REVOKE ALL ON FUNCTION private.mark_household_notification_read(uuid, uuid, uuid)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.mark_household_notification_read(
  p_user_id uuid,
  p_household_id uuid,
  p_notification_id uuid
)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog, private
AS $$
  SELECT private.mark_household_notification_read(p_user_id, p_household_id, p_notification_id);
$$;

REVOKE ALL ON FUNCTION public.mark_household_notification_read(uuid, uuid, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mark_household_notification_read(uuid, uuid, uuid)
  TO service_role;

CREATE OR REPLACE FUNCTION private.inspect_kid_device_credential_status(
  p_credential_hash bytea
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  device public.household_devices%ROWTYPE;
BEGIN
  IF p_credential_hash IS NULL OR octet_length(p_credential_hash) <> 32 THEN
    RETURN 'unknown';
  END IF;

  SELECT * INTO device
  FROM public.household_devices AS d
  WHERE d.credential_hash = p_credential_hash;
  IF NOT FOUND OR device.intended_mode <> 'kid' THEN
    RETURN 'unknown';
  END IF;
  IF device.revoked_at IS NOT NULL THEN
    RETURN 'revoked';
  END IF;
  RETURN 'active';
END;
$$;

REVOKE ALL ON FUNCTION private.inspect_kid_device_credential_status(bytea)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.inspect_kid_device_credential_status(
  p_credential_hash bytea
)
RETURNS text
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog, private
AS $$
  SELECT private.inspect_kid_device_credential_status(p_credential_hash);
$$;

REVOKE ALL ON FUNCTION public.inspect_kid_device_credential_status(bytea)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.inspect_kid_device_credential_status(bytea)
  TO service_role;

CREATE OR REPLACE FUNCTION private.list_household_adult_emails(
  p_household_id uuid
)
RETURNS TABLE (email text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
BEGIN
  IF p_household_id IS NULL THEN
    RETURN;
  END IF;
  RETURN QUERY
  SELECT u.email::text
  FROM public.household_members AS m
  JOIN auth.users AS u ON u.id = m.user_id
  WHERE m.household_id = p_household_id
    AND m.status = 'active'
    AND u.email IS NOT NULL;
END;
$$;

REVOKE ALL ON FUNCTION private.list_household_adult_emails(uuid)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.list_household_adult_emails(
  p_household_id uuid
)
RETURNS TABLE (email text)
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog, private
AS $$
  SELECT * FROM private.list_household_adult_emails(p_household_id);
$$;

REVOKE ALL ON FUNCTION public.list_household_adult_emails(uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_household_adult_emails(uuid)
  TO service_role;
