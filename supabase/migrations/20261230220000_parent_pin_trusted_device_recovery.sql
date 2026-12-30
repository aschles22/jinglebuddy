-- Issue #119: independently revocable adult sessions and trusted-device PIN recovery.
-- Local/synthetic only. No hosted Supabase or production changes.

-- Multiple devices may hold independently revocable adult application sessions.
-- Keep per-user serialization and the seven-day absolute / twelve-hour inactivity
-- limits, but do not revoke another device's session during a fresh sign-in.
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
  active_count integer;
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'user_id required' USING ERRCODE = '22023';
  END IF;
  IF p_session_key_hash IS NULL OR octet_length(p_session_key_hash) <> 32 THEN
    RAISE EXCEPTION 'Invalid session key hash' USING ERRCODE = '22023';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_user_id::text, 0)
  );

  UPDATE private.adult_sessions
  SET revoked_at = now_ts
  WHERE user_id = p_user_id
    AND revoked_at IS NULL
    AND (absolute_expires_at <= now_ts OR last_activity_at + interval '12 hours' <= now_ts);

  SELECT count(*)::integer INTO active_count
  FROM private.adult_sessions
  WHERE user_id = p_user_id
    AND revoked_at IS NULL
    AND absolute_expires_at > now_ts
    AND last_activity_at + interval '12 hours' > now_ts;

  IF active_count >= 10 THEN
    RAISE EXCEPTION 'Too many active adult sessions' USING ERRCODE = '54000';
  END IF;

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
GRANT EXECUTE ON FUNCTION public.register_adult_session(uuid, bytea) TO service_role;

-- Recovery request tokens are opaque and only their SHA-256 hashes are stored.
CREATE TABLE private.parent_pin_recovery_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash bytea NOT NULL UNIQUE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  requesting_device_id uuid NOT NULL REFERENCES public.household_devices(id) ON DELETE CASCADE,
  requesting_session_key_hash bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  approved_at timestamptz,
  approved_by_device_id uuid REFERENCES public.household_devices(id) ON DELETE CASCADE,
  approved_session_key_hash bytea,
  completed_at timestamptz,
  cancelled_at timestamptz,
  CONSTRAINT parent_pin_recovery_token_hash_length CHECK (octet_length(token_hash) = 32),
  CONSTRAINT parent_pin_recovery_request_session_hash_length CHECK (octet_length(requesting_session_key_hash) = 32),
  CONSTRAINT parent_pin_recovery_approval_session_hash_length CHECK (
    approved_session_key_hash IS NULL OR octet_length(approved_session_key_hash) = 32
  ),
  CONSTRAINT parent_pin_recovery_expiry CHECK (expires_at > created_at),
  CONSTRAINT parent_pin_recovery_approval_pair CHECK (
    (approved_at IS NULL AND approved_by_device_id IS NULL AND approved_session_key_hash IS NULL)
    OR (approved_at IS NOT NULL AND approved_by_device_id IS NOT NULL AND approved_session_key_hash IS NOT NULL)
  )
);

CREATE INDEX parent_pin_recovery_pending_idx
  ON private.parent_pin_recovery_requests(user_id, household_id, expires_at)
  WHERE completed_at IS NULL AND cancelled_at IS NULL;

CREATE TABLE private.parent_pin_recovery_rate_limits (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  device_id uuid NOT NULL REFERENCES public.household_devices(id) ON DELETE CASCADE,
  window_started_at timestamptz NOT NULL DEFAULT now(),
  request_count integer NOT NULL DEFAULT 0 CHECK (request_count >= 0),
  completion_window_started_at timestamptz NOT NULL DEFAULT now(),
  completion_attempt_count integer NOT NULL DEFAULT 0 CHECK (completion_attempt_count >= 0),
  approval_failures integer NOT NULL DEFAULT 0 CHECK (approval_failures >= 0),
  locked_until timestamptz,
  PRIMARY KEY(user_id, device_id)
);

CREATE TABLE private.parent_pin_recovery_account_rate_limits (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  window_started_at timestamptz NOT NULL DEFAULT now(),
  request_count integer NOT NULL DEFAULT 0 CHECK (request_count >= 0)
);

-- Security audit contains event metadata only; never store PINs, tokens, or proofs.
CREATE TABLE private.parent_pin_recovery_audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type text NOT NULL CHECK (event_type IN (
    'requested', 'approved', 'approval_rejected', 'completion_rejected', 'completed', 'cancelled', 'expired'
  )),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  device_id uuid REFERENCES public.household_devices(id) ON DELETE SET NULL,
  request_id uuid,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX parent_pin_recovery_audit_user_time_idx
  ON private.parent_pin_recovery_audit_events(user_id, occurred_at DESC);
CREATE INDEX parent_pin_recovery_audit_household_time_idx
  ON private.parent_pin_recovery_audit_events(household_id, occurred_at DESC);

REVOKE ALL ON TABLE private.parent_pin_recovery_requests
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON TABLE private.parent_pin_recovery_rate_limits
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON TABLE private.parent_pin_recovery_account_rate_limits
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON TABLE private.parent_pin_recovery_audit_events
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.parent_pin_recovery_context_valid(
  p_user_id uuid, p_household_id uuid, p_device_id uuid, p_session_key_hash bytea
)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog
AS $$
  SELECT private.parent_pin_context_is_valid(
    p_user_id, p_household_id, p_device_id, p_session_key_hash
  );
$$;
REVOKE ALL ON FUNCTION private.parent_pin_recovery_context_valid(uuid,uuid,uuid,bytea)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.create_parent_pin_recovery_request(
  p_user_id uuid, p_household_id uuid, p_device_id uuid,
  p_session_key_hash bytea, p_token_hash bytea
)
RETURNS TABLE(request_id uuid, expires_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog
AS $$
DECLARE
  now_ts timestamptz := now();
  v_count integer;
  v_account_count integer;
  v_id uuid;
  v_expires timestamptz := now_ts + interval '15 minutes';
BEGIN
  IF p_token_hash IS NULL OR octet_length(p_token_hash) <> 32
     OR NOT private.parent_pin_recovery_context_valid(
       p_user_id, p_household_id, p_device_id, p_session_key_hash
     ) THEN
    RAISE EXCEPTION 'Parent recovery context is invalid' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM private.parent_pins WHERE user_id = p_user_id) THEN
    RAISE EXCEPTION 'Parent PIN is not configured' USING ERRCODE = '42501';
  END IF;

  INSERT INTO private.parent_pin_recovery_rate_limits(user_id, device_id)
  VALUES (p_user_id, p_device_id)
  ON CONFLICT (user_id, device_id) DO NOTHING;
  SELECT request_count INTO v_count
  FROM private.parent_pin_recovery_rate_limits
  WHERE user_id = p_user_id AND device_id = p_device_id
  FOR UPDATE;

  UPDATE private.parent_pin_recovery_rate_limits
  SET window_started_at = now_ts, request_count = 0, approval_failures = 0, locked_until = NULL
  WHERE user_id = p_user_id AND device_id = p_device_id
    AND window_started_at <= now_ts - interval '1 hour';
  SELECT request_count INTO v_count
  FROM private.parent_pin_recovery_rate_limits
  WHERE user_id = p_user_id AND device_id = p_device_id;

  IF EXISTS (
    SELECT 1 FROM private.parent_pin_recovery_rate_limits
    WHERE user_id = p_user_id AND device_id = p_device_id AND locked_until > now_ts
  ) OR v_count >= 3 THEN
    RAISE EXCEPTION 'Parent PIN recovery request rate limit exceeded' USING ERRCODE = '54000';
  END IF;

  INSERT INTO private.parent_pin_recovery_account_rate_limits(user_id)
  VALUES (p_user_id)
  ON CONFLICT (user_id) DO NOTHING;
  SELECT request_count INTO v_account_count
  FROM private.parent_pin_recovery_account_rate_limits
  WHERE user_id = p_user_id
  FOR UPDATE;
  UPDATE private.parent_pin_recovery_account_rate_limits
  SET window_started_at = now_ts, request_count = 0
  WHERE user_id = p_user_id
    AND window_started_at <= now_ts - interval '1 hour';
  SELECT request_count INTO v_account_count
  FROM private.parent_pin_recovery_account_rate_limits
  WHERE user_id = p_user_id;
  IF v_account_count >= 5 THEN
    RAISE EXCEPTION 'Parent PIN recovery account rate limit exceeded' USING ERRCODE = '54000';
  END IF;

  UPDATE private.parent_pin_recovery_rate_limits
  SET request_count = request_count + 1
  WHERE user_id = p_user_id AND device_id = p_device_id;
  UPDATE private.parent_pin_recovery_account_rate_limits
  SET request_count = request_count + 1
  WHERE user_id = p_user_id;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_user_id::text, 1)
  );

  WITH expired AS (
    UPDATE private.parent_pin_recovery_requests AS r
    SET cancelled_at = now_ts
    WHERE r.user_id = p_user_id AND r.completed_at IS NULL
      AND r.cancelled_at IS NULL AND r.expires_at <= now_ts
    RETURNING r.id, r.user_id, r.household_id, r.requesting_device_id
  )
  INSERT INTO private.parent_pin_recovery_audit_events(
    event_type, user_id, household_id, device_id, request_id
  )
  SELECT 'expired', user_id, household_id, requesting_device_id, id FROM expired;

  WITH superseded AS (
    UPDATE private.parent_pin_recovery_requests
    SET cancelled_at = now_ts
    WHERE user_id = p_user_id AND completed_at IS NULL
      AND cancelled_at IS NULL
    RETURNING id, user_id, household_id, requesting_device_id
  )
  INSERT INTO private.parent_pin_recovery_audit_events(
    event_type, user_id, household_id, device_id, request_id
  )
  SELECT 'cancelled', user_id, household_id, requesting_device_id, id FROM superseded;

  INSERT INTO private.parent_pin_recovery_requests(
    token_hash, user_id, household_id, requesting_device_id,
    requesting_session_key_hash, expires_at
  )
  VALUES (
    p_token_hash, p_user_id, p_household_id, p_device_id,
    p_session_key_hash, v_expires
  )
  RETURNING id INTO v_id;

  INSERT INTO private.parent_pin_recovery_audit_events(
    event_type, user_id, household_id, device_id, request_id
  ) VALUES ('requested', p_user_id, p_household_id, p_device_id, v_id);

  RETURN QUERY SELECT v_id, v_expires;
END;
$$;

CREATE OR REPLACE FUNCTION public.reserve_parent_pin_recovery_completion_attempt(
  p_user_id uuid, p_household_id uuid, p_device_id uuid, p_session_key_hash bytea
)
RETURNS TABLE(allowed boolean, retry_after_seconds integer)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog
AS $reserve$
DECLARE
  v_window_started timestamptz;
  v_count integer;
  v_locked_until timestamptz;
  v_retry integer := 0;
  v_now timestamptz := now();
BEGIN
  IF NOT private.parent_pin_recovery_context_valid(
    p_user_id, p_household_id, p_device_id, p_session_key_hash
  ) THEN
    RAISE EXCEPTION 'Parent recovery context is invalid' USING ERRCODE = '42501';
  END IF;

  INSERT INTO private.parent_pin_recovery_rate_limits(user_id, device_id)
  VALUES (p_user_id, p_device_id)
  ON CONFLICT (user_id, device_id) DO NOTHING;

  SELECT completion_window_started_at, completion_attempt_count, locked_until
  INTO v_window_started, v_count, v_locked_until
  FROM private.parent_pin_recovery_rate_limits
  WHERE user_id = p_user_id AND device_id = p_device_id
  FOR UPDATE;

  IF v_window_started <= v_now - interval '5 minutes' THEN
    UPDATE private.parent_pin_recovery_rate_limits
    SET completion_window_started_at = v_now, completion_attempt_count = 0
    WHERE user_id = p_user_id AND device_id = p_device_id;
    v_window_started := v_now;
    v_count := 0;
  END IF;

  IF v_locked_until > v_now THEN
    v_retry := ceil(extract(epoch FROM (v_locked_until - v_now))::numeric)::integer;
  ELSIF v_count >= 10 THEN
    v_retry := ceil(extract(epoch FROM (v_window_started + interval '5 minutes' - v_now))::numeric)::integer;
  ELSE
    UPDATE private.parent_pin_recovery_rate_limits
    SET completion_attempt_count = completion_attempt_count + 1
    WHERE user_id = p_user_id AND device_id = p_device_id;
  END IF;

  allowed := v_retry = 0;
  retry_after_seconds := v_retry;
  RETURN NEXT;
END;
$reserve$;

CREATE OR REPLACE FUNCTION public.list_parent_pin_recovery_requests(
  p_user_id uuid, p_household_id uuid, p_device_id uuid, p_session_key_hash bytea
)
RETURNS TABLE(
  request_id uuid, created_at timestamptz, expires_at timestamptz,
  requesting_device_id uuid, requesting_device_name text
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog
AS $$
BEGIN
  IF NOT private.parent_pin_recovery_context_valid(
    p_user_id, p_household_id, p_device_id, p_session_key_hash
  ) THEN
    RAISE EXCEPTION 'Parent recovery context is invalid' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT r.id, r.created_at, r.expires_at, r.requesting_device_id, d.display_name
  FROM private.parent_pin_recovery_requests r
  JOIN public.household_devices d ON d.id = r.requesting_device_id
  WHERE r.user_id = p_user_id
    AND r.household_id = p_household_id
    AND r.requesting_device_id <> p_device_id
    AND r.approved_at IS NULL
    AND r.completed_at IS NULL
    AND r.cancelled_at IS NULL
    AND r.expires_at > now()
    AND d.revoked_at IS NULL
    AND d.rolling_expires_at > now()
    AND d.absolute_expires_at > now()
  ORDER BY r.created_at DESC;
END;
$$;

CREATE OR REPLACE FUNCTION public.list_parent_pin_recovery_notifications(
  p_user_id uuid, p_household_id uuid, p_device_id uuid, p_session_key_hash bytea
)
RETURNS TABLE(event_type text, request_id uuid, device_id uuid, occurred_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog
AS $fn$
BEGIN
  IF NOT private.parent_pin_recovery_context_valid(
    p_user_id, p_household_id, p_device_id, p_session_key_hash
  ) THEN
    RAISE EXCEPTION 'Parent recovery context is invalid' USING ERRCODE = '42501';
  END IF;

  WITH expired AS (
    UPDATE private.parent_pin_recovery_requests
    SET cancelled_at = now()
    WHERE household_id = p_household_id
      AND completed_at IS NULL AND cancelled_at IS NULL
      AND expires_at <= now()
    RETURNING id, user_id, household_id, requesting_device_id
  )
  INSERT INTO private.parent_pin_recovery_audit_events(
    event_type, user_id, household_id, device_id, request_id
  )
  SELECT 'expired', user_id, household_id, requesting_device_id, id FROM expired;

  RETURN QUERY
  SELECT e.event_type, e.request_id, e.device_id, e.occurred_at
  FROM private.parent_pin_recovery_audit_events e
  WHERE e.household_id = p_household_id
    AND e.occurred_at > now() - interval '30 days'
  ORDER BY e.occurred_at DESC
  LIMIT 50;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.approve_parent_pin_recovery_request(
  p_user_id uuid, p_household_id uuid, p_approving_device_id uuid,
  p_approving_session_key_hash bytea, p_request_id uuid
)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog
AS $$
DECLARE
  v_created_at timestamptz;
  v_request private.parent_pin_recovery_requests%ROWTYPE;
  v_failures integer;
  v_locked_until timestamptz;
BEGIN
  IF NOT private.parent_pin_recovery_context_valid(
    p_user_id, p_household_id, p_approving_device_id, p_approving_session_key_hash
  ) THEN RETURN false; END IF;

  -- Approval requires a fresh, independently established adult application
  -- session on this second device (created by the magic-link callback).
  SELECT created_at INTO v_created_at
  FROM private.adult_sessions
  WHERE user_id = p_user_id
    AND session_key_hash = p_approving_session_key_hash
    AND revoked_at IS NULL
    AND absolute_expires_at > now()
    AND last_activity_at + interval '12 hours' > now();
  IF v_created_at IS NULL OR v_created_at < now() - interval '5 minutes' THEN
    RETURN false;
  END IF;

  INSERT INTO private.parent_pin_recovery_rate_limits(user_id, device_id)
  VALUES (p_user_id, p_approving_device_id)
  ON CONFLICT (user_id, device_id) DO NOTHING;

  SELECT approval_failures, locked_until
  INTO v_failures, v_locked_until
  FROM private.parent_pin_recovery_rate_limits
  WHERE user_id = p_user_id AND device_id = p_approving_device_id
  FOR UPDATE;
  IF v_failures >= 8 AND v_locked_until > now() THEN
    RAISE EXCEPTION 'Parent PIN recovery attempt rate limit exceeded' USING ERRCODE = '54000';
  END IF;

  SELECT * INTO v_request
  FROM private.parent_pin_recovery_requests
  WHERE id = p_request_id
  FOR UPDATE;

  IF NOT FOUND OR v_request.user_id <> p_user_id
     OR v_request.household_id <> p_household_id
     OR v_request.requesting_device_id = p_approving_device_id
     OR v_request.approved_at IS NOT NULL
     OR v_request.completed_at IS NOT NULL
     OR v_request.cancelled_at IS NOT NULL
     OR v_request.expires_at <= now()
     OR NOT private.parent_pin_recovery_context_valid(
       p_user_id, p_household_id, v_request.requesting_device_id,
       v_request.requesting_session_key_hash
     ) THEN
    UPDATE private.parent_pin_recovery_rate_limits
    SET approval_failures = approval_failures + 1,
        locked_until = CASE WHEN approval_failures + 1 >= 8
          THEN now() + interval '15 minutes' ELSE locked_until END
    WHERE user_id = p_user_id AND device_id = p_approving_device_id;
    INSERT INTO private.parent_pin_recovery_audit_events(
      event_type, user_id, household_id, device_id, request_id
    ) VALUES ('approval_rejected', p_user_id, p_household_id, p_approving_device_id, p_request_id);
    RETURN false;
  END IF;

  UPDATE private.parent_pin_recovery_requests
  SET approved_at = now(),
      approved_by_device_id = p_approving_device_id,
      approved_session_key_hash = p_approving_session_key_hash
  WHERE id = p_request_id AND approved_at IS NULL
    AND completed_at IS NULL AND cancelled_at IS NULL;
  IF NOT FOUND THEN
    UPDATE private.parent_pin_recovery_rate_limits
    SET approval_failures = approval_failures + 1,
        locked_until = CASE WHEN approval_failures + 1 >= 8
          THEN now() + interval '15 minutes' ELSE locked_until END
    WHERE user_id = p_user_id AND device_id = p_approving_device_id;
    INSERT INTO private.parent_pin_recovery_audit_events(
      event_type, user_id, household_id, device_id, request_id
    ) VALUES ('approval_rejected', p_user_id, p_household_id, p_approving_device_id, p_request_id);
    RETURN false;
  END IF;

  UPDATE private.parent_pin_recovery_rate_limits
  SET approval_failures = 0, locked_until = NULL
  WHERE user_id = p_user_id AND device_id = p_approving_device_id;
  INSERT INTO private.parent_pin_recovery_audit_events(
    event_type, user_id, household_id, device_id, request_id
  ) VALUES ('approved', p_user_id, p_household_id, p_approving_device_id, p_request_id);
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.complete_parent_pin_recovery(
  p_user_id uuid, p_household_id uuid, p_requesting_device_id uuid,
  p_requesting_session_key_hash bytea, p_token_hash bytea, p_password_hash text
)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog
AS $$
DECLARE
  v_request private.parent_pin_recovery_requests%ROWTYPE;
  v_version integer;
  v_locked_until timestamptz;
BEGIN
  IF p_token_hash IS NULL OR octet_length(p_token_hash) <> 32
     OR p_password_hash IS NULL OR length(p_password_hash) NOT BETWEEN 80 AND 256
     OR left(p_password_hash, 19) <> 'scrypt$1$16384$8$1$'
     OR NOT private.parent_pin_recovery_context_valid(
       p_user_id, p_household_id, p_requesting_device_id, p_requesting_session_key_hash
     ) THEN
    RAISE EXCEPTION 'Parent recovery context is invalid' USING ERRCODE = '42501';
  END IF;

  INSERT INTO private.parent_pin_recovery_rate_limits(user_id, device_id)
  VALUES (p_user_id, p_requesting_device_id)
  ON CONFLICT (user_id, device_id) DO NOTHING;
  SELECT locked_until
  INTO v_locked_until
  FROM private.parent_pin_recovery_rate_limits
  WHERE user_id = p_user_id AND device_id = p_requesting_device_id
  FOR UPDATE;
  IF v_locked_until > now() THEN
    RAISE EXCEPTION 'Parent PIN recovery attempt rate limit exceeded' USING ERRCODE = '54000';
  END IF;

  SELECT * INTO v_request
  FROM private.parent_pin_recovery_requests
  WHERE token_hash = p_token_hash
  FOR UPDATE;

  IF NOT FOUND OR v_request.user_id <> p_user_id
     OR v_request.household_id <> p_household_id
     OR v_request.requesting_device_id <> p_requesting_device_id
     OR v_request.requesting_session_key_hash <> p_requesting_session_key_hash
     OR v_request.approved_at IS NULL
     OR v_request.approved_by_device_id = p_requesting_device_id
     OR v_request.completed_at IS NOT NULL
     OR v_request.cancelled_at IS NOT NULL
     OR v_request.expires_at <= now()
     OR NOT private.parent_pin_recovery_context_valid(
       p_user_id, p_household_id, v_request.approved_by_device_id,
       v_request.approved_session_key_hash
     ) THEN
    UPDATE private.parent_pin_recovery_rate_limits
    SET approval_failures = approval_failures + 1,
        locked_until = CASE WHEN approval_failures + 1 >= 8
          THEN now() + interval '15 minutes' ELSE locked_until END
    WHERE user_id = p_user_id AND device_id = p_requesting_device_id;
    INSERT INTO private.parent_pin_recovery_audit_events(
      event_type, user_id, household_id, device_id, request_id
    ) VALUES ('completion_rejected', p_user_id, p_household_id, p_requesting_device_id, v_request.id);
    RETURN 0;
  END IF;

  UPDATE private.parent_pins
  SET password_hash = p_password_hash, version = version + 1, updated_at = now()
  WHERE user_id = p_user_id
  RETURNING version INTO v_version;
  IF v_version IS NULL THEN
    RAISE EXCEPTION 'Parent PIN is not configured' USING ERRCODE = '42501';
  END IF;

  UPDATE private.parent_step_up_authorizations
  SET revoked_at = now()
  WHERE user_id = p_user_id AND revoked_at IS NULL;

  UPDATE private.parent_pin_recovery_requests
  SET completed_at = now()
  WHERE user_id = p_user_id AND completed_at IS NULL AND cancelled_at IS NULL;

  UPDATE private.parent_pin_recovery_rate_limits
  SET approval_failures = 0, locked_until = NULL
  WHERE user_id = p_user_id AND device_id = p_requesting_device_id;

  INSERT INTO private.parent_pin_recovery_audit_events(
    event_type, user_id, household_id, device_id, request_id
  ) VALUES ('completed', p_user_id, p_household_id, p_requesting_device_id, v_request.id);

  RETURN v_version;
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_parent_pin_recovery_request(
  p_user_id uuid, p_household_id uuid, p_device_id uuid,
  p_session_key_hash bytea, p_token_hash bytea
)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog
AS $$
BEGIN
  IF p_token_hash IS NULL OR octet_length(p_token_hash) <> 32
     OR NOT private.parent_pin_recovery_context_valid(
       p_user_id, p_household_id, p_device_id, p_session_key_hash
     ) THEN RETURN false; END IF;
  UPDATE private.parent_pin_recovery_requests
  SET cancelled_at = now()
  WHERE token_hash = p_token_hash
    AND user_id = p_user_id AND household_id = p_household_id
    AND requesting_device_id = p_device_id
    AND requesting_session_key_hash = p_session_key_hash
    AND approved_at IS NULL AND completed_at IS NULL AND cancelled_at IS NULL
    AND expires_at > now();
  IF FOUND THEN
    INSERT INTO private.parent_pin_recovery_audit_events(
      event_type, user_id, household_id, device_id, request_id
    )
    SELECT 'cancelled', p_user_id, p_household_id, p_device_id, id
    FROM private.parent_pin_recovery_requests WHERE token_hash = p_token_hash;
    RETURN true;
  END IF;
  RETURN false;
END;
$$;

REVOKE ALL ON FUNCTION public.create_parent_pin_recovery_request(uuid,uuid,uuid,bytea,bytea)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.reserve_parent_pin_recovery_completion_attempt(uuid,uuid,uuid,bytea)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.list_parent_pin_recovery_requests(uuid,uuid,uuid,bytea)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.list_parent_pin_recovery_notifications(uuid,uuid,uuid,bytea)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.approve_parent_pin_recovery_request(uuid,uuid,uuid,bytea,uuid)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.complete_parent_pin_recovery(uuid,uuid,uuid,bytea,bytea,text)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cancel_parent_pin_recovery_request(uuid,uuid,uuid,bytea,bytea)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_parent_pin_recovery_request(uuid,uuid,uuid,bytea,bytea) TO service_role;
GRANT EXECUTE ON FUNCTION public.reserve_parent_pin_recovery_completion_attempt(uuid,uuid,uuid,bytea) TO service_role;
GRANT EXECUTE ON FUNCTION public.list_parent_pin_recovery_requests(uuid,uuid,uuid,bytea) TO service_role;
GRANT EXECUTE ON FUNCTION public.list_parent_pin_recovery_notifications(uuid,uuid,uuid,bytea) TO service_role;
GRANT EXECUTE ON FUNCTION public.approve_parent_pin_recovery_request(uuid,uuid,uuid,bytea,uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.complete_parent_pin_recovery(uuid,uuid,uuid,bytea,bytea,text) TO service_role;
GRANT EXECUTE ON FUNCTION public.cancel_parent_pin_recovery_request(uuid,uuid,uuid,bytea,bytea) TO service_role;
