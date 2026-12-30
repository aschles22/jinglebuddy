-- Issue #75: scope bulk device revoke to paired_by_user_id; move device
-- mutation RPCs to service_role-only (server endpoints, not client Data API).
-- Local-only. No hosted changes.

DROP FUNCTION IF EXISTS public.issue_household_device(uuid, bytea, bytea);
DROP FUNCTION IF EXISTS private.issue_household_device(uuid, bytea, bytea);

CREATE OR REPLACE FUNCTION private.issue_household_device(
  p_user_id uuid,
  p_household_id uuid,
  p_credential_hash bytea,
  p_session_key_hash bytea
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  membership_ok boolean;
  session_ok boolean;
  new_id uuid;
  now_ts timestamptz := now();
BEGIN
  IF p_user_id IS NULL
     OR p_household_id IS NULL
     OR p_credential_hash IS NULL
     OR octet_length(p_credential_hash) <> 32
     OR p_session_key_hash IS NULL
     OR octet_length(p_session_key_hash) <> 32 THEN
    RAISE EXCEPTION 'Invalid device issuance parameters' USING ERRCODE = '22023';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM private.adult_sessions AS s
    WHERE s.session_key_hash = p_session_key_hash AND s.user_id = p_user_id
      AND s.revoked_at IS NULL AND s.absolute_expires_at > now_ts
      AND s.last_activity_at + interval '12 hours' > now_ts
  ) INTO session_ok;
  IF NOT session_ok THEN
    RAISE EXCEPTION 'Valid application session required for device issuance' USING ERRCODE = '42501';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.household_members AS m
    WHERE m.household_id = p_household_id AND m.user_id = p_user_id AND m.status = 'active'
  ) INTO membership_ok;
  IF NOT membership_ok THEN
    RAISE EXCEPTION 'Active membership required for device issuance' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.household_devices (
    household_id, credential_hash, paired_by_user_id,
    created_at, last_seen_at, rolling_expires_at, absolute_expires_at
  ) VALUES (
    p_household_id, p_credential_hash, p_user_id,
    now_ts, now_ts, now_ts + interval '30 days', now_ts + interval '90 days'
  ) RETURNING id INTO new_id;
  RETURN new_id;
END;
$$;
REVOKE ALL ON FUNCTION private.issue_household_device(uuid, uuid, bytea, bytea)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.issue_household_device(
  p_user_id uuid, p_household_id uuid, p_credential_hash bytea, p_session_key_hash bytea
)
RETURNS uuid LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, private AS $$
  SELECT private.issue_household_device(p_user_id, p_household_id, p_credential_hash, p_session_key_hash);
$$;
REVOKE ALL ON FUNCTION public.issue_household_device(uuid, uuid, bytea, bytea)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.issue_household_device(uuid, uuid, bytea, bytea) TO service_role;

DROP FUNCTION IF EXISTS public.revoke_household_device(uuid, bytea);
DROP FUNCTION IF EXISTS private.revoke_household_device(uuid, bytea);

CREATE OR REPLACE FUNCTION private.revoke_household_device(
  p_user_id uuid, p_device_id uuid, p_session_key_hash bytea
)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  target_household uuid; membership_ok boolean; session_ok boolean; updated integer;
  now_ts timestamptz := now();
BEGIN
  IF p_user_id IS NULL OR p_device_id IS NULL OR p_session_key_hash IS NULL
     OR octet_length(p_session_key_hash) <> 32 THEN RETURN false; END IF;

  SELECT EXISTS (
    SELECT 1 FROM private.adult_sessions AS s
    WHERE s.session_key_hash = p_session_key_hash AND s.user_id = p_user_id
      AND s.revoked_at IS NULL AND s.absolute_expires_at > now_ts
      AND s.last_activity_at + interval '12 hours' > now_ts
  ) INTO session_ok;
  IF NOT session_ok THEN RETURN false; END IF;

  SELECT d.household_id INTO target_household FROM public.household_devices AS d
  WHERE d.id = p_device_id AND d.revoked_at IS NULL;
  IF target_household IS NULL THEN RETURN false; END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.household_members AS m
    WHERE m.household_id = target_household AND m.user_id = p_user_id AND m.status = 'active'
  ) INTO membership_ok;
  IF NOT membership_ok THEN RETURN false; END IF;

  UPDATE public.household_devices SET revoked_at = now(), revoked_by_user_id = p_user_id
  WHERE id = p_device_id AND revoked_at IS NULL;
  GET DIAGNOSTICS updated = ROW_COUNT;
  RETURN updated > 0;
END;
$$;
REVOKE ALL ON FUNCTION private.revoke_household_device(uuid, uuid, bytea)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.revoke_household_device(
  p_user_id uuid, p_device_id uuid, p_session_key_hash bytea
)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, private AS $$
  SELECT private.revoke_household_device(p_user_id, p_device_id, p_session_key_hash);
$$;
REVOKE ALL ON FUNCTION public.revoke_household_device(uuid, uuid, bytea)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_household_device(uuid, uuid, bytea) TO service_role;

DROP FUNCTION IF EXISTS public.revoke_all_household_devices_for_caller(bytea);
DROP FUNCTION IF EXISTS private.revoke_all_household_devices_for_caller(bytea);

CREATE OR REPLACE FUNCTION private.revoke_all_household_devices_for_caller(
  p_user_id uuid, p_session_key_hash bytea
)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  session_ok boolean; revoked_count integer; now_ts timestamptz := now();
BEGIN
  IF p_user_id IS NULL OR p_session_key_hash IS NULL
     OR octet_length(p_session_key_hash) <> 32 THEN
    RAISE EXCEPTION 'Valid application session required for device revocation' USING ERRCODE = '42501';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM private.adult_sessions AS s
    WHERE s.session_key_hash = p_session_key_hash AND s.user_id = p_user_id
      AND s.revoked_at IS NULL AND s.absolute_expires_at > now_ts
      AND s.last_activity_at + interval '12 hours' > now_ts
  ) INTO session_ok;
  IF NOT session_ok THEN
    RAISE EXCEPTION 'Valid application session required for device revocation' USING ERRCODE = '42501';
  END IF;

  -- Scope: only credentials this adult paired (not other adults' devices).
  UPDATE public.household_devices AS d
  SET revoked_at = now_ts, revoked_by_user_id = p_user_id
  WHERE d.revoked_at IS NULL AND d.paired_by_user_id = p_user_id;

  GET DIAGNOSTICS revoked_count = ROW_COUNT;
  RETURN revoked_count;
END;
$$;
REVOKE ALL ON FUNCTION private.revoke_all_household_devices_for_caller(uuid, bytea)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.revoke_all_household_devices_for_caller(
  p_user_id uuid, p_session_key_hash bytea
)
RETURNS integer LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, private AS $$
  SELECT private.revoke_all_household_devices_for_caller(p_user_id, p_session_key_hash);
$$;
REVOKE ALL ON FUNCTION public.revoke_all_household_devices_for_caller(uuid, bytea)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_all_household_devices_for_caller(uuid, bytea) TO service_role;
