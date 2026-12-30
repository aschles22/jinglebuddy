-- Issue #85: device pairing protocol + household-scoped device revoke.
-- Local / synthetic only. No hosted changes.
--
-- Policies (founder-approved 2026-12-30):
-- 1. Parent additional-device enrollment uses the same approval rule as child QR.
-- 2. Any active household adult may revoke any device in that household.
--
-- Pairing flow:
--   create (unpaired device) → approve (parent session + membership)
--   → claim (unpaired device presents token once) → credential issued.

ALTER TABLE public.household_devices
  ADD COLUMN IF NOT EXISTS intended_mode text NOT NULL DEFAULT 'kid'
    CONSTRAINT household_devices_intended_mode_check
      CHECK (intended_mode IN ('parent', 'kid')),
  ADD COLUMN IF NOT EXISTS display_name text;

CREATE TABLE private.device_pairing_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash bytea NOT NULL UNIQUE,
  intended_mode text NOT NULL
    CONSTRAINT device_pairing_requests_intended_mode_check
      CHECK (intended_mode IN ('parent', 'kid')),
  display_name text,
  household_id uuid REFERENCES public.households(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  approved_at timestamptz,
  approved_by_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  cancelled_at timestamptz,
  claimed_at timestamptz,
  device_id uuid,
  rate_bucket_hash bytea,
  CONSTRAINT device_pairing_requests_token_hash_length
    CHECK (octet_length(token_hash) = 32),
  CONSTRAINT device_pairing_requests_rate_bucket_hash_length
    CHECK (rate_bucket_hash IS NULL OR octet_length(rate_bucket_hash) = 32),
  CONSTRAINT device_pairing_requests_expiry_after_create
    CHECK (expires_at > created_at)
);

CREATE INDEX device_pairing_requests_expires_at_idx
  ON private.device_pairing_requests (expires_at)
  WHERE claimed_at IS NULL AND cancelled_at IS NULL;

REVOKE ALL ON TABLE private.device_pairing_requests
  FROM PUBLIC, anon, authenticated, service_role;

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
  UPDATE public.household_devices
  SET revoked_at = now_ts, revoked_by_user_id = p_user_id
  WHERE id = p_device_id AND revoked_at IS NULL;
  GET DIAGNOSTICS updated = ROW_COUNT;
  RETURN updated > 0;
END;
$$;

CREATE OR REPLACE FUNCTION private.create_device_pairing_request(
  p_token_hash bytea, p_intended_mode text, p_display_name text DEFAULT NULL,
  p_rate_bucket_hash bytea DEFAULT NULL
)
RETURNS TABLE (request_id uuid, expires_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE now_ts timestamptz := now(); recent_count integer;
BEGIN
  IF p_token_hash IS NULL OR octet_length(p_token_hash) <> 32 THEN
    RAISE EXCEPTION 'Invalid pairing token' USING ERRCODE = '22023';
  END IF;
  IF p_intended_mode IS NULL OR p_intended_mode NOT IN ('parent', 'kid') THEN
    RAISE EXCEPTION 'Invalid intended mode' USING ERRCODE = '22023';
  END IF;
  IF p_rate_bucket_hash IS NOT NULL THEN
    SELECT count(*)::integer INTO recent_count
    FROM private.device_pairing_requests AS r
    WHERE r.rate_bucket_hash = p_rate_bucket_hash
      AND r.created_at > now_ts - interval '15 minutes';
    IF recent_count >= 10 THEN
      RAISE EXCEPTION 'Pairing request rate limit exceeded' USING ERRCODE = '54000';
    END IF;
  END IF;
  RETURN QUERY
  INSERT INTO private.device_pairing_requests (
    token_hash, intended_mode, display_name, expires_at, rate_bucket_hash
  ) VALUES (
    p_token_hash, p_intended_mode, NULLIF(btrim(p_display_name), ''),
    now_ts + interval '5 minutes', p_rate_bucket_hash
  )
  RETURNING private.device_pairing_requests.id, private.device_pairing_requests.expires_at;
END;
$$;
REVOKE ALL ON FUNCTION private.create_device_pairing_request(bytea, text, text, bytea)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.create_device_pairing_request(
  p_token_hash bytea, p_intended_mode text, p_display_name text DEFAULT NULL,
  p_rate_bucket_hash bytea DEFAULT NULL
)
RETURNS TABLE (request_id uuid, expires_at timestamptz)
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, private AS $$
  SELECT * FROM private.create_device_pairing_request(
    p_token_hash, p_intended_mode, p_display_name, p_rate_bucket_hash
  );
$$;
REVOKE ALL ON FUNCTION public.create_device_pairing_request(bytea, text, text, bytea)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_device_pairing_request(bytea, text, text, bytea)
  TO service_role;

CREATE OR REPLACE FUNCTION private.approve_device_pairing_request(
  p_user_id uuid, p_session_key_hash bytea, p_household_id uuid,
  p_request_id uuid, p_token_hash bytea
)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE session_ok boolean; membership_ok boolean; now_ts timestamptz := now(); updated integer;
BEGIN
  IF p_user_id IS NULL OR p_session_key_hash IS NULL OR octet_length(p_session_key_hash) <> 32
     OR p_household_id IS NULL OR p_request_id IS NULL
     OR p_token_hash IS NULL OR octet_length(p_token_hash) <> 32 THEN RETURN false; END IF;
  SELECT EXISTS (
    SELECT 1 FROM private.adult_sessions AS s
    WHERE s.session_key_hash = p_session_key_hash AND s.user_id = p_user_id
      AND s.revoked_at IS NULL AND s.absolute_expires_at > now_ts
      AND s.last_activity_at + interval '12 hours' > now_ts
  ) INTO session_ok;
  IF NOT session_ok THEN RETURN false; END IF;
  SELECT EXISTS (
    SELECT 1 FROM public.household_members AS m
    WHERE m.household_id = p_household_id AND m.user_id = p_user_id AND m.status = 'active'
  ) INTO membership_ok;
  IF NOT membership_ok THEN RETURN false; END IF;
  UPDATE private.device_pairing_requests AS r
  SET approved_at = now_ts, approved_by_user_id = p_user_id, household_id = p_household_id
  WHERE r.id = p_request_id AND r.token_hash = p_token_hash
    AND r.cancelled_at IS NULL AND r.claimed_at IS NULL AND r.approved_at IS NULL
    AND r.expires_at > now_ts;
  GET DIAGNOSTICS updated = ROW_COUNT;
  RETURN updated > 0;
END;
$$;
REVOKE ALL ON FUNCTION private.approve_device_pairing_request(uuid, bytea, uuid, uuid, bytea)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.approve_device_pairing_request(
  p_user_id uuid, p_session_key_hash bytea, p_household_id uuid,
  p_request_id uuid, p_token_hash bytea
)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, private AS $$
  SELECT private.approve_device_pairing_request(
    p_user_id, p_session_key_hash, p_household_id, p_request_id, p_token_hash
  );
$$;
REVOKE ALL ON FUNCTION public.approve_device_pairing_request(uuid, bytea, uuid, uuid, bytea)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.approve_device_pairing_request(uuid, bytea, uuid, uuid, bytea)
  TO service_role;

CREATE OR REPLACE FUNCTION private.claim_device_pairing_request(
  p_token_hash bytea, p_credential_hash bytea
)
RETURNS TABLE (device_id uuid, household_id uuid, intended_mode text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE req private.device_pairing_requests%ROWTYPE; new_id uuid; now_ts timestamptz := now();
BEGIN
  IF p_token_hash IS NULL OR octet_length(p_token_hash) <> 32
     OR p_credential_hash IS NULL OR octet_length(p_credential_hash) <> 32 THEN RETURN; END IF;
  SELECT * INTO req FROM private.device_pairing_requests AS r
  WHERE r.token_hash = p_token_hash FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;
  IF req.cancelled_at IS NOT NULL OR req.claimed_at IS NOT NULL OR req.approved_at IS NULL
     OR req.household_id IS NULL OR req.expires_at <= now_ts THEN RETURN; END IF;
  INSERT INTO public.household_devices (
    household_id, credential_hash, paired_by_user_id,
    created_at, last_seen_at, rolling_expires_at, absolute_expires_at,
    intended_mode, display_name
  ) VALUES (
    req.household_id, p_credential_hash, req.approved_by_user_id,
    now_ts, now_ts, now_ts + interval '30 days', now_ts + interval '90 days',
    req.intended_mode, req.display_name
  ) RETURNING id INTO new_id;
  UPDATE private.device_pairing_requests
  SET claimed_at = now_ts, device_id = new_id
  WHERE id = req.id AND claimed_at IS NULL;
  device_id := new_id; household_id := req.household_id; intended_mode := req.intended_mode;
  RETURN NEXT;
END;
$$;
REVOKE ALL ON FUNCTION private.claim_device_pairing_request(bytea, bytea)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.claim_device_pairing_request(
  p_token_hash bytea, p_credential_hash bytea
)
RETURNS TABLE (device_id uuid, household_id uuid, intended_mode text)
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, private AS $$
  SELECT * FROM private.claim_device_pairing_request(p_token_hash, p_credential_hash);
$$;
REVOKE ALL ON FUNCTION public.claim_device_pairing_request(bytea, bytea)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_device_pairing_request(bytea, bytea) TO service_role;

CREATE OR REPLACE FUNCTION private.cancel_device_pairing_request(
  p_user_id uuid, p_session_key_hash bytea, p_household_id uuid, p_request_id uuid
)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE session_ok boolean; membership_ok boolean; now_ts timestamptz := now(); updated integer;
BEGIN
  IF p_user_id IS NULL OR p_session_key_hash IS NULL OR octet_length(p_session_key_hash) <> 32
     OR p_household_id IS NULL OR p_request_id IS NULL THEN RETURN false; END IF;
  SELECT EXISTS (
    SELECT 1 FROM private.adult_sessions AS s
    WHERE s.session_key_hash = p_session_key_hash AND s.user_id = p_user_id
      AND s.revoked_at IS NULL AND s.absolute_expires_at > now_ts
      AND s.last_activity_at + interval '12 hours' > now_ts
  ) INTO session_ok;
  IF NOT session_ok THEN RETURN false; END IF;
  SELECT EXISTS (
    SELECT 1 FROM public.household_members AS m
    WHERE m.household_id = p_household_id AND m.user_id = p_user_id AND m.status = 'active'
  ) INTO membership_ok;
  IF NOT membership_ok THEN RETURN false; END IF;
  UPDATE private.device_pairing_requests AS r SET cancelled_at = now_ts
  WHERE r.id = p_request_id AND r.claimed_at IS NULL AND r.cancelled_at IS NULL
    AND (r.household_id IS NULL OR r.household_id = p_household_id)
    AND (r.approved_at IS NULL OR r.approved_by_user_id = p_user_id OR r.household_id = p_household_id);
  GET DIAGNOSTICS updated = ROW_COUNT;
  RETURN updated > 0;
END;
$$;
REVOKE ALL ON FUNCTION private.cancel_device_pairing_request(uuid, bytea, uuid, uuid)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.cancel_device_pairing_request(
  p_user_id uuid, p_session_key_hash bytea, p_household_id uuid, p_request_id uuid
)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, private AS $$
  SELECT private.cancel_device_pairing_request(
    p_user_id, p_session_key_hash, p_household_id, p_request_id
  );
$$;
REVOKE ALL ON FUNCTION public.cancel_device_pairing_request(uuid, bytea, uuid, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_device_pairing_request(uuid, bytea, uuid, uuid)
  TO service_role;

CREATE OR REPLACE FUNCTION private.list_household_devices(
  p_user_id uuid, p_session_key_hash bytea, p_household_id uuid
)
RETURNS TABLE (
  device_id uuid, display_name text, intended_mode text, created_at timestamptz,
  last_seen_at timestamptz, rolling_expires_at timestamptz, absolute_expires_at timestamptz,
  revoked_at timestamptz, paired_by_user_id uuid
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE session_ok boolean; membership_ok boolean; now_ts timestamptz := now();
BEGIN
  IF p_user_id IS NULL OR p_session_key_hash IS NULL OR octet_length(p_session_key_hash) <> 32
     OR p_household_id IS NULL THEN RETURN; END IF;
  SELECT EXISTS (
    SELECT 1 FROM private.adult_sessions AS s
    WHERE s.session_key_hash = p_session_key_hash AND s.user_id = p_user_id
      AND s.revoked_at IS NULL AND s.absolute_expires_at > now_ts
      AND s.last_activity_at + interval '12 hours' > now_ts
  ) INTO session_ok;
  IF NOT session_ok THEN RETURN; END IF;
  SELECT EXISTS (
    SELECT 1 FROM public.household_members AS m
    WHERE m.household_id = p_household_id AND m.user_id = p_user_id AND m.status = 'active'
  ) INTO membership_ok;
  IF NOT membership_ok THEN RETURN; END IF;
  RETURN QUERY
  SELECT d.id, d.display_name, d.intended_mode, d.created_at, d.last_seen_at,
         d.rolling_expires_at, d.absolute_expires_at, d.revoked_at, d.paired_by_user_id
  FROM public.household_devices AS d
  WHERE d.household_id = p_household_id
  ORDER BY d.created_at DESC;
END;
$$;
REVOKE ALL ON FUNCTION private.list_household_devices(uuid, bytea, uuid)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.list_household_devices(
  p_user_id uuid, p_session_key_hash bytea, p_household_id uuid
)
RETURNS TABLE (
  device_id uuid, display_name text, intended_mode text, created_at timestamptz,
  last_seen_at timestamptz, rolling_expires_at timestamptz, absolute_expires_at timestamptz,
  revoked_at timestamptz, paired_by_user_id uuid
)
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, private AS $$
  SELECT * FROM private.list_household_devices(p_user_id, p_session_key_hash, p_household_id);
$$;
REVOKE ALL ON FUNCTION public.list_household_devices(uuid, bytea, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_household_devices(uuid, bytea, uuid) TO service_role;
