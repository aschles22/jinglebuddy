-- Issue #75 Slice 4: trusted registration path, session-bound device mutations,
-- server-mediated Kid Mode validation, corrected privilege surface (PR #115).
-- Local-only. No hosted Supabase changes.

-- ---------------------------------------------------------------------------
-- 1. Registration: service_role only (trusted server path after code exchange).
--    Authenticated EXECUTE removed so a refreshable JWT cannot reset 7-day lifetime.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION private.register_adult_session(
  p_user_id uuid,
  p_session_key_hash bytea
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  new_id uuid;
  now_ts timestamptz := now();
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'user_id required' USING ERRCODE = '22023';
  END IF;

  IF p_session_key_hash IS NULL OR octet_length(p_session_key_hash) <> 32 THEN
    RAISE EXCEPTION 'Invalid session key hash' USING ERRCODE = '22023';
  END IF;

  UPDATE private.adult_sessions
  SET revoked_at = now_ts
  WHERE user_id = p_user_id AND revoked_at IS NULL;

  INSERT INTO private.adult_sessions (
    user_id, session_key_hash, created_at, last_activity_at, absolute_expires_at
  )
  VALUES (
    p_user_id, p_session_key_hash, now_ts, now_ts, now_ts + interval '7 days'
  )
  RETURNING id INTO new_id;

  RETURN new_id;
END;
$$;

REVOKE ALL ON FUNCTION private.register_adult_session(uuid, bytea)
  FROM PUBLIC, anon, authenticated, service_role;

DROP FUNCTION IF EXISTS public.register_adult_session(bytea);
DROP FUNCTION IF EXISTS private.register_adult_session(bytea);

CREATE OR REPLACE FUNCTION public.register_adult_session(
  p_user_id uuid,
  p_session_key_hash bytea
)
RETURNS uuid LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, private AS $$
  SELECT private.register_adult_session(p_user_id, p_session_key_hash);
$$;
REVOKE ALL ON FUNCTION public.register_adult_session(uuid, bytea)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.register_adult_session(uuid, bytea) TO service_role;

-- ---------------------------------------------------------------------------
-- 2. Device mutations: require the specific application session from the request
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION private.issue_household_device(
  p_household_id uuid,
  p_credential_hash bytea,
  p_session_key_hash bytea
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  uid uuid;
  membership_ok boolean;
  session_ok boolean;
  new_id uuid;
  now_ts timestamptz := now();
BEGIN
  uid := private.require_authenticated_user_id();

  IF p_household_id IS NULL
     OR p_credential_hash IS NULL
     OR octet_length(p_credential_hash) <> 32
     OR p_session_key_hash IS NULL
     OR octet_length(p_session_key_hash) <> 32 THEN
    RAISE EXCEPTION 'Invalid device issuance parameters' USING ERRCODE = '22023';
  END IF;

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
    RAISE EXCEPTION 'Valid application session required for device issuance'
      USING ERRCODE = '42501';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.household_members AS m
    WHERE m.household_id = p_household_id
      AND m.user_id = uid
      AND m.status = 'active'
  ) INTO membership_ok;

  IF NOT membership_ok THEN
    RAISE EXCEPTION 'Active membership required for device issuance'
      USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.household_devices (
    household_id, credential_hash, paired_by_user_id,
    created_at, last_seen_at, rolling_expires_at, absolute_expires_at
  )
  VALUES (
    p_household_id, p_credential_hash, uid,
    now_ts, now_ts, now_ts + interval '30 days', now_ts + interval '90 days'
  )
  RETURNING id INTO new_id;

  RETURN new_id;
END;
$$;

REVOKE ALL ON FUNCTION private.issue_household_device(uuid, bytea, bytea)
  FROM PUBLIC, anon, authenticated, service_role;

DROP FUNCTION IF EXISTS public.issue_household_device(uuid, bytea);
DROP FUNCTION IF EXISTS private.issue_household_device(uuid, bytea);

CREATE OR REPLACE FUNCTION public.issue_household_device(
  p_household_id uuid,
  p_credential_hash bytea,
  p_session_key_hash bytea
)
RETURNS uuid LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, private AS $$
  SELECT private.issue_household_device(p_household_id, p_credential_hash, p_session_key_hash);
$$;
REVOKE ALL ON FUNCTION public.issue_household_device(uuid, bytea, bytea)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.issue_household_device(uuid, bytea, bytea) TO authenticated;

CREATE OR REPLACE FUNCTION private.revoke_household_device(
  p_device_id uuid,
  p_session_key_hash bytea
)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  uid uuid;
  target_household uuid;
  membership_ok boolean;
  session_ok boolean;
  updated integer;
  now_ts timestamptz := now();
BEGIN
  uid := private.require_authenticated_user_id();

  IF p_device_id IS NULL
     OR p_session_key_hash IS NULL
     OR octet_length(p_session_key_hash) <> 32 THEN
    RETURN false;
  END IF;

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
    RETURN false;
  END IF;

  SELECT d.household_id INTO target_household
  FROM public.household_devices AS d
  WHERE d.id = p_device_id AND d.revoked_at IS NULL;

  IF target_household IS NULL THEN
    RETURN false;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.household_members AS m
    WHERE m.household_id = target_household
      AND m.user_id = uid
      AND m.status = 'active'
  ) INTO membership_ok;

  IF NOT membership_ok THEN
    RETURN false;
  END IF;

  UPDATE public.household_devices
  SET revoked_at = now(), revoked_by_user_id = uid
  WHERE id = p_device_id AND revoked_at IS NULL;

  GET DIAGNOSTICS updated = ROW_COUNT;
  RETURN updated > 0;
END;
$$;

REVOKE ALL ON FUNCTION private.revoke_household_device(uuid, bytea)
  FROM PUBLIC, anon, authenticated, service_role;

DROP FUNCTION IF EXISTS public.revoke_household_device(uuid);
DROP FUNCTION IF EXISTS private.revoke_household_device(uuid);

CREATE OR REPLACE FUNCTION public.revoke_household_device(
  p_device_id uuid,
  p_session_key_hash bytea
)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, private AS $$
  SELECT private.revoke_household_device(p_device_id, p_session_key_hash);
$$;
REVOKE ALL ON FUNCTION public.revoke_household_device(uuid, bytea)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.revoke_household_device(uuid, bytea) TO authenticated;

-- ---------------------------------------------------------------------------
-- 3. Kid Mode server-mediated validation (service_role only; no anon grant)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.validate_device_credential_server(
  p_credential_hash bytea
)
RETURNS TABLE (device_id uuid, household_id uuid)
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, private AS $$
  SELECT * FROM private.validate_device_credential(p_credential_hash);
$$;
REVOKE ALL ON FUNCTION public.validate_device_credential_server(bytea)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.validate_device_credential_server(bytea) TO service_role;
