-- Issue #119: bind each adult application session to one parent-mode device.
-- A fresh adult authentication creates an independent session; the first valid
-- parent-device context binds that session to exactly one trusted device.

ALTER TABLE private.adult_sessions
  ADD COLUMN IF NOT EXISTS device_id uuid
  REFERENCES public.household_devices(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS adult_sessions_device_active_idx
  ON private.adult_sessions(device_id)
  WHERE revoked_at IS NULL AND device_id IS NOT NULL;

CREATE OR REPLACE FUNCTION private.bind_adult_session_to_parent_device(
  p_user_id uuid, p_session_key_hash bytea, p_household_id uuid, p_device_id uuid
)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog
AS $$
DECLARE
  v_bound_device_id uuid;
BEGIN
  IF p_user_id IS NULL OR p_session_key_hash IS NULL
     OR octet_length(p_session_key_hash) <> 32
     OR p_household_id IS NULL OR p_device_id IS NULL THEN
    RETURN false;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.household_devices d
    WHERE d.id = p_device_id AND d.household_id = p_household_id
      AND d.intended_mode = 'parent' AND d.revoked_at IS NULL
      AND d.rolling_expires_at > now() AND d.absolute_expires_at > now()
  ) OR NOT EXISTS (
    SELECT 1 FROM public.household_members m
    WHERE m.user_id = p_user_id AND m.household_id = p_household_id
      AND m.status = 'active'
  ) THEN
    RETURN false;
  END IF;

  SELECT s.device_id INTO v_bound_device_id
  FROM private.adult_sessions s
  WHERE s.user_id = p_user_id
    AND s.session_key_hash = p_session_key_hash
    AND s.revoked_at IS NULL
    AND s.absolute_expires_at > now()
    AND s.last_activity_at + interval '12 hours' > now()
  FOR UPDATE;

  IF NOT FOUND THEN RETURN false; END IF;
  IF v_bound_device_id IS NOT NULL AND v_bound_device_id <> p_device_id THEN
    RETURN false;
  END IF;

  UPDATE private.adult_sessions
  SET device_id = p_device_id
  WHERE user_id = p_user_id AND session_key_hash = p_session_key_hash
    AND revoked_at IS NULL AND (device_id IS NULL OR device_id = p_device_id);

  RETURN FOUND;
END;
$$;
REVOKE ALL ON FUNCTION private.bind_adult_session_to_parent_device(uuid,bytea,uuid,uuid)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.bind_adult_session_to_parent_device(
  p_user_id uuid, p_session_key_hash bytea, p_household_id uuid, p_device_id uuid
)
RETURNS boolean
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, private
AS $$
  SELECT private.bind_adult_session_to_parent_device(
    p_user_id, p_session_key_hash, p_household_id, p_device_id
  );
$$;
REVOKE ALL ON FUNCTION public.bind_adult_session_to_parent_device(uuid,bytea,uuid,uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bind_adult_session_to_parent_device(uuid,bytea,uuid,uuid)
  TO service_role;

-- Parent PIN/recovery context must use the exact device bound to the session.
CREATE OR REPLACE FUNCTION private.parent_pin_context_is_valid(
  p_user_id uuid, p_household_id uuid, p_device_id uuid, p_session_key_hash bytea
)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog
AS $$
  SELECT p_user_id IS NOT NULL
    AND p_household_id IS NOT NULL
    AND p_device_id IS NOT NULL
    AND p_session_key_hash IS NOT NULL
    AND octet_length(p_session_key_hash) = 32
    AND EXISTS (
      SELECT 1 FROM private.adult_sessions s
      WHERE s.user_id = p_user_id
        AND s.session_key_hash = p_session_key_hash
        AND s.device_id = p_device_id
        AND s.revoked_at IS NULL
        AND s.absolute_expires_at > now()
        AND s.last_activity_at + interval '12 hours' > now()
    )
    AND EXISTS (
      SELECT 1 FROM public.household_members m
      WHERE m.user_id = p_user_id AND m.household_id = p_household_id
        AND m.status = 'active'
    )
    AND EXISTS (
      SELECT 1 FROM public.household_devices d
      WHERE d.id = p_device_id AND d.household_id = p_household_id
        AND d.intended_mode = 'parent' AND d.revoked_at IS NULL
        AND d.rolling_expires_at > now() AND d.absolute_expires_at > now()
    );
$$;
REVOKE ALL ON FUNCTION private.parent_pin_context_is_valid(uuid,uuid,uuid,bytea)
  FROM PUBLIC, anon, authenticated, service_role;
