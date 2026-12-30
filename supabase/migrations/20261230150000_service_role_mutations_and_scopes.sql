-- Issue #75: service_role-only for device validate + adult session revoke;
-- individual device revoke scoped to paired_by_user_id.
-- Local-only. No hosted changes.

REVOKE ALL ON FUNCTION public.validate_device_credential(bytea)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.validate_device_credential(bytea) TO service_role;

DROP FUNCTION IF EXISTS public.revoke_adult_session(bytea);
DROP FUNCTION IF EXISTS private.revoke_adult_session(bytea);

CREATE OR REPLACE FUNCTION private.revoke_adult_session(
  p_user_id uuid,
  p_session_key_hash bytea
)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  updated integer;
BEGIN
  IF p_user_id IS NULL
     OR p_session_key_hash IS NULL
     OR octet_length(p_session_key_hash) <> 32 THEN
    RETURN false;
  END IF;

  UPDATE private.adult_sessions
  SET revoked_at = now()
  WHERE session_key_hash = p_session_key_hash
    AND user_id = p_user_id
    AND revoked_at IS NULL;

  GET DIAGNOSTICS updated = ROW_COUNT;
  RETURN updated > 0;
END;
$$;

REVOKE ALL ON FUNCTION private.revoke_adult_session(uuid, bytea)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.revoke_adult_session(
  p_user_id uuid,
  p_session_key_hash bytea
)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, private AS $$
  SELECT private.revoke_adult_session(p_user_id, p_session_key_hash);
$$;
REVOKE ALL ON FUNCTION public.revoke_adult_session(uuid, bytea)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_adult_session(uuid, bytea) TO service_role;

DROP FUNCTION IF EXISTS public.revoke_all_adult_sessions_for_caller();
DROP FUNCTION IF EXISTS private.revoke_all_adult_sessions_for_caller();

CREATE OR REPLACE FUNCTION private.revoke_all_adult_sessions_for_caller(
  p_user_id uuid
)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  revoked_count integer;
BEGIN
  IF p_user_id IS NULL THEN
    RETURN 0;
  END IF;

  UPDATE private.adult_sessions
  SET revoked_at = now()
  WHERE user_id = p_user_id
    AND revoked_at IS NULL;

  GET DIAGNOSTICS revoked_count = ROW_COUNT;
  RETURN revoked_count;
END;
$$;

REVOKE ALL ON FUNCTION private.revoke_all_adult_sessions_for_caller(uuid)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.revoke_all_adult_sessions_for_caller(
  p_user_id uuid
)
RETURNS integer LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, private AS $$
  SELECT private.revoke_all_adult_sessions_for_caller(p_user_id);
$$;
REVOKE ALL ON FUNCTION public.revoke_all_adult_sessions_for_caller(uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_all_adult_sessions_for_caller(uuid)
  TO service_role;

CREATE OR REPLACE FUNCTION private.revoke_household_device(
  p_user_id uuid,
  p_device_id uuid,
  p_session_key_hash bytea
)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  session_ok boolean;
  updated integer;
  now_ts timestamptz := now();
BEGIN
  IF p_user_id IS NULL
     OR p_device_id IS NULL
     OR p_session_key_hash IS NULL
     OR octet_length(p_session_key_hash) <> 32 THEN
    RETURN false;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM private.adult_sessions AS s
    WHERE s.session_key_hash = p_session_key_hash
      AND s.user_id = p_user_id
      AND s.revoked_at IS NULL
      AND s.absolute_expires_at > now_ts
      AND s.last_activity_at + interval '12 hours' > now_ts
  ) INTO session_ok;

  IF NOT session_ok THEN
    RETURN false;
  END IF;

  UPDATE public.household_devices
  SET revoked_at = now(), revoked_by_user_id = p_user_id
  WHERE id = p_device_id
    AND revoked_at IS NULL
    AND paired_by_user_id = p_user_id;

  GET DIAGNOSTICS updated = ROW_COUNT;
  RETURN updated > 0;
END;
$$;

CREATE OR REPLACE FUNCTION public.revoke_household_device(
  p_user_id uuid,
  p_device_id uuid,
  p_session_key_hash bytea
)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, private AS $$
  SELECT private.revoke_household_device(p_user_id, p_device_id, p_session_key_hash);
$$;
REVOKE ALL ON FUNCTION public.revoke_household_device(uuid, uuid, bytea)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_household_device(uuid, uuid, bytea)
  TO service_role;
