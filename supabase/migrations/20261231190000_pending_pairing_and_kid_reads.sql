-- Pending pairing visibility and household binding for local/DEV.
-- Kid Mode reads stay on the server; this migration adds no client grants.

CREATE OR REPLACE FUNCTION private.bind_pending_pairing_request_household(
  p_request_id uuid,
  p_household_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE updated integer;
BEGIN
  IF p_request_id IS NULL OR p_household_id IS NULL THEN
    RETURN false;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.households h WHERE h.id = p_household_id) THEN
    RETURN false;
  END IF;
  UPDATE private.device_pairing_requests
  SET household_id = p_household_id
  WHERE id = p_request_id
    AND claimed_at IS NULL
    AND cancelled_at IS NULL
    AND expires_at > now()
    AND (household_id IS NULL OR household_id = p_household_id);
  GET DIAGNOSTICS updated = ROW_COUNT;
  RETURN updated = 1;
END;
$$;
REVOKE ALL ON FUNCTION private.bind_pending_pairing_request_household(uuid, uuid)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.bind_pending_pairing_request_household(
  p_request_id uuid,
  p_household_id uuid
)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog, private
AS $$
  SELECT private.bind_pending_pairing_request_household(p_request_id, p_household_id);
$$;
REVOKE ALL ON FUNCTION public.bind_pending_pairing_request_household(uuid, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bind_pending_pairing_request_household(uuid, uuid)
  TO service_role;

CREATE OR REPLACE FUNCTION private.preview_device_pairing_request(
  p_user_id uuid,
  p_session_key_hash bytea,
  p_household_id uuid,
  p_request_id uuid,
  p_token_hash bytea
)
RETURNS TABLE (
  request_id uuid,
  intended_mode text,
  display_name text,
  expires_at timestamptz,
  request_status text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  session_ok boolean;
  membership_ok boolean;
  req private.device_pairing_requests%ROWTYPE;
  now_ts timestamptz := now();
BEGIN
  IF p_user_id IS NULL OR p_session_key_hash IS NULL OR octet_length(p_session_key_hash) <> 32
     OR p_household_id IS NULL OR p_request_id IS NULL
     OR p_token_hash IS NULL OR octet_length(p_token_hash) <> 32 THEN
    RETURN;
  END IF;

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

  SELECT * INTO req
  FROM private.device_pairing_requests AS r
  WHERE r.id = p_request_id AND r.token_hash = p_token_hash;
  IF NOT FOUND THEN RETURN; END IF;
  IF req.household_id IS NOT NULL AND req.household_id <> p_household_id THEN
    RETURN;
  END IF;

  IF req.household_id IS NULL AND req.cancelled_at IS NULL AND req.claimed_at IS NULL AND req.expires_at > now_ts THEN
    UPDATE private.device_pairing_requests
    SET household_id = p_household_id
    WHERE id = req.id AND household_id IS NULL;
    req.household_id := p_household_id;
  END IF;

  request_id := req.id;
  intended_mode := req.intended_mode;
  display_name := req.display_name;
  expires_at := req.expires_at;
  request_status := CASE
    WHEN req.cancelled_at IS NOT NULL THEN 'cancelled'
    WHEN req.claimed_at IS NOT NULL THEN 'claimed'
    WHEN req.approved_at IS NOT NULL THEN 'approved'
    WHEN req.expires_at <= now_ts THEN 'expired'
    ELSE 'pending'
  END;
  RETURN NEXT;
END;
$$;

CREATE OR REPLACE FUNCTION private.list_household_pairing_requests(
  p_user_id uuid,
  p_session_key_hash bytea,
  p_household_id uuid
)
RETURNS TABLE (
  request_id uuid,
  display_name text,
  intended_mode text,
  expires_at timestamptz,
  request_status text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  session_ok boolean;
  membership_ok boolean;
  now_ts timestamptz := now();
BEGIN
  IF p_user_id IS NULL OR p_session_key_hash IS NULL OR octet_length(p_session_key_hash) <> 32
     OR p_household_id IS NULL THEN
    RETURN;
  END IF;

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
  SELECT r.id, r.display_name, r.intended_mode, r.expires_at,
    CASE
      WHEN r.approved_at IS NOT NULL THEN 'approved'
      ELSE 'pending'
    END
  FROM private.device_pairing_requests AS r
  WHERE r.household_id = p_household_id
    AND r.claimed_at IS NULL
    AND r.cancelled_at IS NULL
    AND r.expires_at > now_ts
  ORDER BY r.created_at DESC;
END;
$$;
REVOKE ALL ON FUNCTION private.list_household_pairing_requests(uuid, bytea, uuid)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.list_household_pairing_requests(
  p_user_id uuid,
  p_session_key_hash bytea,
  p_household_id uuid
)
RETURNS TABLE (
  request_id uuid,
  display_name text,
  intended_mode text,
  expires_at timestamptz,
  request_status text
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog, private
AS $$
  SELECT * FROM private.list_household_pairing_requests(
    p_user_id, p_session_key_hash, p_household_id
  );
$$;
REVOKE ALL ON FUNCTION public.list_household_pairing_requests(uuid, bytea, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_household_pairing_requests(uuid, bytea, uuid)
  TO service_role;

-- Cancel only requests already bound to this household.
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
    AND r.household_id = p_household_id;
  GET DIAGNOSTICS updated = ROW_COUNT;
  RETURN updated > 0;
END;
$$;
