-- Keep a pairing request on the household that first bound it.
-- Approval may set household_id only when it is still unbound, or when it
-- already matches the approving household.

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
    AND r.expires_at > now_ts
    AND (r.household_id IS NULL OR r.household_id = p_household_id);
  GET DIAGNOSTICS updated = ROW_COUNT;
  RETURN updated > 0;
END;
$$;

CREATE OR REPLACE FUNCTION private.approve_kid_device_pairing_request(
  p_user_id uuid,
  p_session_key_hash bytea,
  p_household_id uuid,
  p_request_id uuid,
  p_token_hash bytea
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  session_ok boolean;
  membership_ok boolean;
  now_ts timestamptz := now();
  updated integer;
BEGIN
  IF p_user_id IS NULL OR p_session_key_hash IS NULL OR octet_length(p_session_key_hash) <> 32
     OR p_household_id IS NULL OR p_request_id IS NULL
     OR p_token_hash IS NULL OR octet_length(p_token_hash) <> 32 THEN
    RETURN false;
  END IF;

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
  WHERE r.id = p_request_id
    AND r.token_hash = p_token_hash
    AND r.intended_mode = 'kid'
    AND r.cancelled_at IS NULL
    AND r.claimed_at IS NULL
    AND r.approved_at IS NULL
    AND r.expires_at > now_ts
    AND (r.household_id IS NULL OR r.household_id = p_household_id);
  GET DIAGNOSTICS updated = ROW_COUNT;
  RETURN updated > 0;
END;
$$;
