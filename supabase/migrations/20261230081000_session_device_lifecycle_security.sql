-- Issue #75 Slice 4 security corrections (PR #115 review blockers):
-- 1. Restrict adult session registration to recent auth events (trusted callback path)
--    and revoke prior sessions so an existing JWT cannot reset the 7-day absolute lifetime.
-- 2. Define issue_household_device with application-session + membership enforcement.
-- 3. Extend rolling_expires_at on successful device validation (capped by absolute).
-- 4. Require active application session for device revocation.
-- 5. Keep validate_device_credential off anon (server-mediated path only).
-- 6. Least-privilege grants.

-- ---------------------------------------------------------------------------
-- 1. Harden register_adult_session
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION private.register_adult_session(p_session_key_hash bytea)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  uid uuid;
  jwt_iat bigint;
  new_id uuid;
  now_ts timestamptz := now();
BEGIN
  uid := private.require_authenticated_user_id();

  -- Proof of trusted registration path: JWT must have been issued recently
  -- (auth callback / code exchange). Prevents a still-valid JWT from creating
  -- a fresh application session and resetting the 7-day absolute lifetime later.
  jwt_iat := (auth.jwt() ->> 'iat')::bigint;
  IF jwt_iat IS NULL OR (extract(epoch from now_ts) - jwt_iat) > 120 THEN
    RAISE EXCEPTION 'Adult session registration requires a recent authentication event'
      USING ERRCODE = '42501';
  END IF;

  IF p_session_key_hash IS NULL OR octet_length(p_session_key_hash) <> 32 THEN
    RAISE EXCEPTION 'Invalid session key hash' USING ERRCODE = '22023';
  END IF;

  -- Single active registry entry: revoke any prior non-revoked sessions for this user.
  UPDATE private.adult_sessions
  SET revoked_at = now_ts
  WHERE user_id = uid AND revoked_at IS NULL;

  INSERT INTO private.adult_sessions (
    user_id, session_key_hash, created_at, last_activity_at, absolute_expires_at
  )
  VALUES (
    uid, p_session_key_hash, now_ts, now_ts, now_ts + interval '7 days'
  )
  RETURNING id INTO new_id;

  RETURN new_id;
END;
$$;

REVOKE ALL ON FUNCTION private.register_adult_session(bytea)
  FROM PUBLIC, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3. Device validation: extend rolling_expires_at on success
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION private.validate_device_credential(p_credential_hash bytea)
RETURNS TABLE (device_id uuid, household_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  found_id uuid;
  found_household uuid;
  found_absolute timestamptz;
  rolling_window interval := interval '30 days';
BEGIN
  IF p_credential_hash IS NULL OR octet_length(p_credential_hash) <> 32 THEN
    RETURN;
  END IF;

  SELECT d.id, d.household_id, d.absolute_expires_at
  INTO found_id, found_household, found_absolute
  FROM public.household_devices AS d
  WHERE d.credential_hash = p_credential_hash
    AND d.revoked_at IS NULL
    AND d.rolling_expires_at > now()
    AND d.absolute_expires_at > now()
  FOR UPDATE
  LIMIT 1;

  IF found_id IS NULL THEN
    RETURN;
  END IF;

  -- Rolling extension, capped by absolute_expires_at.
  UPDATE public.household_devices
  SET
    last_seen_at = now(),
    rolling_expires_at = LEAST(now() + rolling_window, found_absolute)
  WHERE id = found_id
    AND revoked_at IS NULL;

  device_id := found_id;
  household_id := found_household;
  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION private.validate_device_credential(bytea)
  FROM PUBLIC, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 4. Device revocation requires a valid application session
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION private.revoke_household_device(p_device_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  uid uuid;
  target_household uuid;
  membership_ok boolean;
  has_active_app_session boolean;
  updated integer;
BEGIN
  uid := private.require_authenticated_user_id();

  IF p_device_id IS NULL THEN
    RETURN false;
  END IF;

  -- Require a non-revoked, non-expired application session for the caller.
  SELECT EXISTS (
    SELECT 1
    FROM private.adult_sessions AS s
    WHERE s.user_id = uid
      AND s.revoked_at IS NULL
      AND s.absolute_expires_at > now()
      AND s.last_activity_at + interval '12 hours' > now()
  ) INTO has_active_app_session;

  IF NOT has_active_app_session THEN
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

REVOKE ALL ON FUNCTION private.revoke_household_device(uuid)
  FROM PUBLIC, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. Device credential issuance (server path; requires active membership + app session)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION private.issue_household_device(
  p_household_id uuid,
  p_credential_hash bytea
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  uid uuid;
  membership_ok boolean;
  has_active_app_session boolean;
  new_id uuid;
  now_ts timestamptz := now();
BEGIN
  uid := private.require_authenticated_user_id();

  IF p_household_id IS NULL
     OR p_credential_hash IS NULL
     OR octet_length(p_credential_hash) <> 32 THEN
    RAISE EXCEPTION 'Invalid device issuance parameters' USING ERRCODE = '22023';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM private.adult_sessions AS s
    WHERE s.user_id = uid
      AND s.revoked_at IS NULL
      AND s.absolute_expires_at > now_ts
      AND s.last_activity_at + interval '12 hours' > now_ts
  ) INTO has_active_app_session;

  IF NOT has_active_app_session THEN
    RAISE EXCEPTION 'Active application session required for device issuance'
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
    household_id,
    credential_hash,
    paired_by_user_id,
    created_at,
    last_seen_at,
    rolling_expires_at,
    absolute_expires_at
  )
  VALUES (
    p_household_id,
    p_credential_hash,
    uid,
    now_ts,
    now_ts,
    now_ts + interval '30 days',
    now_ts + interval '90 days'
  )
  RETURNING id INTO new_id;

  RETURN new_id;
END;
$$;

REVOKE ALL ON FUNCTION private.issue_household_device(uuid, bytea)
  FROM PUBLIC, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Public wrappers (re-create; least-privilege grants)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.register_adult_session(p_session_key_hash bytea)
RETURNS uuid LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, private AS $$
  SELECT private.register_adult_session(p_session_key_hash);
$$;
REVOKE ALL ON FUNCTION public.register_adult_session(bytea)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.register_adult_session(bytea) TO authenticated;

CREATE OR REPLACE FUNCTION public.validate_adult_session(
  p_session_key_hash bytea,
  p_touch boolean DEFAULT true
)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, private AS $$
  SELECT private.validate_adult_session(p_session_key_hash, p_touch);
$$;
REVOKE ALL ON FUNCTION public.validate_adult_session(bytea, boolean)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.validate_adult_session(bytea, boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.revoke_all_adult_sessions_for_caller()
RETURNS integer LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, private AS $$
  SELECT private.revoke_all_adult_sessions_for_caller();
$$;
REVOKE ALL ON FUNCTION public.revoke_all_adult_sessions_for_caller()
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.revoke_all_adult_sessions_for_caller() TO authenticated;

CREATE OR REPLACE FUNCTION public.revoke_adult_session(p_session_key_hash bytea)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, private AS $$
  SELECT private.revoke_adult_session(p_session_key_hash);
$$;
REVOKE ALL ON FUNCTION public.revoke_adult_session(bytea)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.revoke_adult_session(bytea) TO authenticated;

-- Device validation: EXECUTE for authenticated only. Kid Mode (anon) must use
-- a server-mediated path; the RPC is intentionally not granted to anon.
CREATE OR REPLACE FUNCTION public.validate_device_credential(p_credential_hash bytea)
RETURNS TABLE (device_id uuid, household_id uuid)
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, private AS $$
  SELECT * FROM private.validate_device_credential(p_credential_hash);
$$;
REVOKE ALL ON FUNCTION public.validate_device_credential(bytea)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.validate_device_credential(bytea) TO authenticated;

CREATE OR REPLACE FUNCTION public.revoke_household_device(p_device_id uuid)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, private AS $$
  SELECT private.revoke_household_device(p_device_id);
$$;
REVOKE ALL ON FUNCTION public.revoke_household_device(uuid)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.revoke_household_device(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.issue_household_device(
  p_household_id uuid,
  p_credential_hash bytea
)
RETURNS uuid LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, private AS $$
  SELECT private.issue_household_device(p_household_id, p_credential_hash);
$$;
REVOKE ALL ON FUNCTION public.issue_household_device(uuid, bytea)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.issue_household_device(uuid, bytea) TO authenticated;
