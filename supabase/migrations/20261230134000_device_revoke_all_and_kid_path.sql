-- Issue #75: revoke all household devices on sign-out-everywhere;
-- supports Kid Mode device-context endpoint (server-mediated validation).
-- Local-only. No hosted changes.

CREATE OR REPLACE FUNCTION private.revoke_all_household_devices_for_caller(
  p_session_key_hash bytea
)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  uid uuid;
  session_ok boolean;
  revoked_count integer;
  now_ts timestamptz := now();
BEGIN
  uid := private.require_authenticated_user_id();

  IF p_session_key_hash IS NULL OR octet_length(p_session_key_hash) <> 32 THEN
    RETURN 0;
  END IF;

  -- Require the specific application session presented by the request.
  SELECT EXISTS (
    SELECT 1
    FROM private.adult_sessions AS s
    WHERE s.session_key_hash = p_session_key_hash
      AND s.user_id = uid
      AND s.revoked_at IS NULL
      AND s.absolute_expires_at > now_ts
      AND s.last_activity_at + interval '12 hours' > now_ts
  ) INTO session_ok;

  IF NOT session_ok THEN
    RETURN 0;
  END IF;

  UPDATE public.household_devices AS d
  SET revoked_at = now_ts, revoked_by_user_id = uid
  WHERE d.revoked_at IS NULL
    AND d.household_id IN (
      SELECT m.household_id
      FROM public.household_members AS m
      WHERE m.user_id = uid AND m.status = 'active'
    );

  GET DIAGNOSTICS revoked_count = ROW_COUNT;
  RETURN revoked_count;
END;
$$;

REVOKE ALL ON FUNCTION private.revoke_all_household_devices_for_caller(bytea)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.revoke_all_household_devices_for_caller(
  p_session_key_hash bytea
)
RETURNS integer LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, private AS $$
  SELECT private.revoke_all_household_devices_for_caller(p_session_key_hash);
$$;
REVOKE ALL ON FUNCTION public.revoke_all_household_devices_for_caller(bytea)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.revoke_all_household_devices_for_caller(bytea) TO authenticated;
