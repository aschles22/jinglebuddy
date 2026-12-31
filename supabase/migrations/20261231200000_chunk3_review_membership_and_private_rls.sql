-- Chunk 3 local/DEV: defense-in-depth for mission review and private tables.
-- service_role still bypasses RLS. Application checks remain the HTTP boundary.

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
  IF NOT EXISTS (
    SELECT 1
    FROM public.household_members AS m
    WHERE m.household_id = p_household_id
      AND m.user_id = p_user_id
      AND m.status = 'active'
  ) THEN
    RAISE EXCEPTION 'Invalid review context' USING ERRCODE = '42501';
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

ALTER TABLE private.adult_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.device_pairing_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.household_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.household_security_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.parent_pin_rate_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.parent_pin_recovery_account_rate_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.parent_pin_recovery_audit_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.parent_pin_recovery_rate_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.parent_pin_recovery_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.parent_pins ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.parent_step_up_authorizations ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON ALL TABLES IN SCHEMA private FROM PUBLIC, anon, authenticated;
