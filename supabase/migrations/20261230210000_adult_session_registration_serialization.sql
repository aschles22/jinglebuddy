-- Issue #75 Slice 4 hardening: serialize replacement of the per-user adult application session.
-- This prevents concurrent trusted auth callbacks from leaving multiple active registry rows.

CREATE OR REPLACE FUNCTION private.register_adult_session(
  p_user_id uuid,
  p_session_key_hash bytea
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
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

  -- Serialize registrations for this adult. The lock is transaction-scoped,
  -- so concurrent callbacks cannot both revoke the previous row and insert
  -- separate active rows. Hash collisions only cause harmless extra waiting.
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_user_id::text, 0)
  );

  UPDATE private.adult_sessions
  SET revoked_at = now_ts
  WHERE user_id = p_user_id
    AND revoked_at IS NULL;

  INSERT INTO private.adult_sessions (
    user_id,
    session_key_hash,
    created_at,
    last_activity_at,
    absolute_expires_at
  )
  VALUES (
    p_user_id,
    p_session_key_hash,
    now_ts,
    now_ts,
    now_ts + interval '7 days'
  )
  RETURNING id INTO new_id;

  RETURN new_id;
END;
$$;

REVOKE ALL ON FUNCTION private.register_adult_session(uuid, bytea)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.register_adult_session(
  p_user_id uuid,
  p_session_key_hash bytea
)
RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog, private
AS $$
  SELECT private.register_adult_session(p_user_id, p_session_key_hash);
$$;

REVOKE ALL ON FUNCTION public.register_adult_session(uuid, bytea)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.register_adult_session(uuid, bytea)
  TO service_role;
