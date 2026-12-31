-- Chunk 3/5 local DEV migration.
-- 1. Atomic parent review: approve + points ledger in one transaction.
-- 2. Kid-mode pairing preview/approve that rejects parent-mode requests.
-- service_role bypasses RLS; callers must already enforce adult/session/membership/device checks.

CREATE OR REPLACE FUNCTION private.review_mission_submission(
  p_user_id uuid,
  p_household_id uuid,
  p_submission_id uuid,
  p_action text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  submission public.mission_submissions%ROWTYPE;
  mission_points integer;
  existing_award uuid;
  now_ts timestamptz := now();
BEGIN
  IF p_user_id IS NULL OR p_household_id IS NULL OR p_submission_id IS NULL THEN
    RAISE EXCEPTION 'Invalid review context' USING ERRCODE = '42501';
  END IF;
  IF p_action IS NULL OR p_action NOT IN ('approve', 'redo') THEN
    RAISE EXCEPTION 'Invalid review action' USING ERRCODE = '22023';
  END IF;

  SELECT *
    INTO submission
  FROM public.mission_submissions AS s
  WHERE s.id = p_submission_id
    AND s.household_id = p_household_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Submission not found' USING ERRCODE = 'P0002';
  END IF;

  IF p_action = 'approve' THEN
    SELECT l.id
      INTO existing_award
    FROM public.points_ledger AS l
    WHERE l.submission_id = submission.id;

    IF submission.status = 'approved' AND existing_award IS NOT NULL THEN
      RETURN 'already_approved';
    END IF;
  END IF;

  IF submission.status <> 'pending_approval' THEN
    RAISE EXCEPTION 'Submission is not pending' USING ERRCODE = 'P0001';
  END IF;

  IF p_action = 'redo' THEN
    UPDATE public.mission_submissions
    SET status = 'redo_requested',
        reviewed_at = now_ts,
        reviewed_by_user_id = p_user_id
    WHERE id = submission.id
      AND household_id = p_household_id
      AND status = 'pending_approval';
    RETURN 'redo_requested';
  END IF;

  SELECT m.points
    INTO mission_points
  FROM public.missions AS m
  WHERE m.id = submission.mission_id
    AND m.household_id = p_household_id;

  IF mission_points IS NULL OR mission_points < 1 THEN
    RAISE EXCEPTION 'Mission points unavailable' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.mission_submissions
  SET status = 'approved',
      reviewed_at = now_ts,
      reviewed_by_user_id = p_user_id
  WHERE id = submission.id
    AND household_id = p_household_id
    AND status = 'pending_approval';

  INSERT INTO public.points_ledger (
    household_id, child_id, submission_id, points_awarded, approved_by_user_id, approved_at
  ) VALUES (
    p_household_id, submission.child_id, submission.id, mission_points, p_user_id, now_ts
  );

  RETURN 'approved';
END;
$$;

REVOKE ALL ON FUNCTION private.review_mission_submission(uuid, uuid, uuid, text)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.review_mission_submission(
  p_user_id uuid,
  p_household_id uuid,
  p_submission_id uuid,
  p_action text
)
RETURNS text
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog, private
AS $$
  SELECT private.review_mission_submission(p_user_id, p_household_id, p_submission_id, p_action);
$$;

REVOKE ALL ON FUNCTION public.review_mission_submission(uuid, uuid, uuid, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.review_mission_submission(uuid, uuid, uuid, text)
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

REVOKE ALL ON FUNCTION private.preview_device_pairing_request(uuid, bytea, uuid, uuid, bytea)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.preview_device_pairing_request(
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
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog, private
AS $$
  SELECT * FROM private.preview_device_pairing_request(
    p_user_id, p_session_key_hash, p_household_id, p_request_id, p_token_hash
  );
$$;

REVOKE ALL ON FUNCTION public.preview_device_pairing_request(uuid, bytea, uuid, uuid, bytea)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.preview_device_pairing_request(uuid, bytea, uuid, uuid, bytea)
  TO service_role;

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
    AND r.expires_at > now_ts;
  GET DIAGNOSTICS updated = ROW_COUNT;
  RETURN updated > 0;
END;
$$;

REVOKE ALL ON FUNCTION private.approve_kid_device_pairing_request(uuid, bytea, uuid, uuid, bytea)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.approve_kid_device_pairing_request(
  p_user_id uuid,
  p_session_key_hash bytea,
  p_household_id uuid,
  p_request_id uuid,
  p_token_hash bytea
)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog, private
AS $$
  SELECT private.approve_kid_device_pairing_request(
    p_user_id, p_session_key_hash, p_household_id, p_request_id, p_token_hash
  );
$$;

REVOKE ALL ON FUNCTION public.approve_kid_device_pairing_request(uuid, bytea, uuid, uuid, bytea)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.approve_kid_device_pairing_request(uuid, bytea, uuid, uuid, bytea)
  TO service_role;
