-- Issue #85: narrow, atomic Kid Mode mission submission operation.
-- Household-device trust is validated server-side; the operation rechecks the
-- device under lock so a concurrent revocation cannot race a submission.

CREATE OR REPLACE FUNCTION private.submit_mission_for_device(
  p_device_id uuid,
  p_household_id uuid,
  p_mission_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  trusted_household_id uuid;
  assigned_child_id uuid;
  latest_status text;
  next_cycle integer;
  new_submission_id uuid;
  now_ts timestamptz := now();
BEGIN
  IF p_device_id IS NULL OR p_household_id IS NULL OR p_mission_id IS NULL THEN
    RAISE EXCEPTION 'Invalid submission context' USING ERRCODE = '42501';
  END IF;

  -- Lock the device against concurrent revocation until this transaction ends.
  SELECT d.household_id
    INTO trusted_household_id
  FROM public.household_devices AS d
  WHERE d.id = p_device_id
    AND d.household_id = p_household_id
    AND d.revoked_at IS NULL
    AND d.rolling_expires_at > now_ts
    AND d.absolute_expires_at > now_ts
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Device context is not authorized' USING ERRCODE = '42501';
  END IF;

  -- Serialize submissions for a mission, including concurrent first attempts.
  SELECT m.assigned_child_id
    INTO assigned_child_id
  FROM public.missions AS m
  WHERE m.id = p_mission_id
    AND m.household_id = trusted_household_id
  FOR UPDATE;

  IF NOT FOUND OR assigned_child_id IS NULL THEN
    RAISE EXCEPTION 'Mission is not available for submission' USING ERRCODE = '42501';
  END IF;

  SELECT s.status, s.cycle_number
    INTO latest_status, next_cycle
  FROM public.mission_submissions AS s
  WHERE s.mission_id = p_mission_id
  ORDER BY s.cycle_number DESC
  LIMIT 1;

  IF FOUND THEN
    IF latest_status <> 'redo_requested' THEN
      RAISE EXCEPTION 'Mission already has a submission for this cycle'
        USING ERRCODE = 'P0001';
    END IF;
    next_cycle := next_cycle + 1;
  ELSE
    next_cycle := 1;
  END IF;

  INSERT INTO public.mission_submissions (
    household_id, mission_id, child_id, cycle_number, status, submitted_at
  )
  VALUES (
    trusted_household_id, p_mission_id, assigned_child_id,
    next_cycle, 'pending_approval', now_ts
  )
  RETURNING id INTO new_submission_id;

  RETURN new_submission_id;
END;
$$;

REVOKE ALL ON FUNCTION private.submit_mission_for_device(uuid, uuid, uuid)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.submit_mission_for_device(
  p_device_id uuid,
  p_household_id uuid,
  p_mission_id uuid
)
RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog, private
AS $$
  SELECT private.submit_mission_for_device(p_device_id, p_household_id, p_mission_id);
$$;

REVOKE ALL ON FUNCTION public.submit_mission_for_device(uuid, uuid, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_mission_for_device(uuid, uuid, uuid)
  TO service_role;
