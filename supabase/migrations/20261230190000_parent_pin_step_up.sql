-- Issue #75 Slice 5: adult PIN step-up, account/device rate controls.
-- Local/synthetic implementation only. No hosted changes.
-- Scrypt is used because the deployed Cloudflare Workers runtime does not
-- expose native Argon2; node:crypto scrypt is supported there. Parameters
-- are fixed by the application verifier and recorded in the encoded hash.

CREATE TABLE private.parent_pins (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  password_hash text NOT NULL,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT parent_pins_hash_length CHECK (length(password_hash) BETWEEN 80 AND 256)
);

CREATE TABLE private.parent_pin_rate_limits (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  scope_key text NOT NULL,
  request_window_started_at timestamptz NOT NULL DEFAULT now(),
  request_count integer NOT NULL DEFAULT 0 CHECK (request_count >= 0),
  failure_window_started_at timestamptz NOT NULL DEFAULT now(),
  failed_attempts integer NOT NULL DEFAULT 0 CHECK (failed_attempts >= 0),
  next_allowed_at timestamptz,
  locked_until timestamptz,
  PRIMARY KEY (user_id, scope_key),
  CONSTRAINT parent_pin_rate_scope_check CHECK (
    scope_key = 'account' OR scope_key LIKE 'device:%'
  )
);

CREATE TABLE private.parent_step_up_authorizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash bytea NOT NULL UNIQUE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  device_id uuid NOT NULL REFERENCES public.household_devices(id) ON DELETE CASCADE,
  session_key_hash bytea NOT NULL,
  pin_version integer NOT NULL CHECK (pin_version > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  CONSTRAINT parent_step_up_token_hash_length CHECK (octet_length(token_hash) = 32),
  CONSTRAINT parent_step_up_session_hash_length CHECK (octet_length(session_key_hash) = 32),
  CONSTRAINT parent_step_up_expiry CHECK (expires_at > created_at)
);

CREATE INDEX parent_step_up_context_idx
  ON private.parent_step_up_authorizations(user_id, household_id, device_id, expires_at)
  WHERE revoked_at IS NULL;

REVOKE ALL ON TABLE private.parent_pins FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON TABLE private.parent_pin_rate_limits FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON TABLE private.parent_step_up_authorizations FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.parent_pin_context_is_valid(
  p_user_id uuid,
  p_household_id uuid,
  p_device_id uuid,
  p_session_key_hash bytea
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
  SELECT p_user_id IS NOT NULL
    AND p_household_id IS NOT NULL
    AND p_device_id IS NOT NULL
    AND p_session_key_hash IS NOT NULL
    AND octet_length(p_session_key_hash) = 32
    AND EXISTS (
      SELECT 1 FROM private.adult_sessions s
      WHERE s.user_id = p_user_id
        AND s.session_key_hash = p_session_key_hash
        AND s.revoked_at IS NULL
        AND s.absolute_expires_at > now()
        AND s.last_activity_at + interval '12 hours' > now()
    )
    AND EXISTS (
      SELECT 1 FROM public.household_members m
      WHERE m.user_id = p_user_id
        AND m.household_id = p_household_id
        AND m.status = 'active'
    )
    AND EXISTS (
      SELECT 1 FROM public.household_devices d
      WHERE d.id = p_device_id
        AND d.household_id = p_household_id
        AND d.revoked_at IS NULL
        AND d.rolling_expires_at > now()
        AND d.absolute_expires_at > now()
    );
$$;
REVOKE ALL ON FUNCTION private.parent_pin_context_is_valid(uuid, uuid, uuid, bytea)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.establish_parent_pin(
  p_user_id uuid,
  p_household_id uuid,
  p_device_id uuid,
  p_session_key_hash bytea,
  p_password_hash text
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE v_version integer;
BEGIN
  IF NOT private.parent_pin_context_is_valid(
    p_user_id, p_household_id, p_device_id, p_session_key_hash
  ) THEN
    RAISE EXCEPTION 'Parent authorization context is invalid' USING ERRCODE = '42501';
  END IF;

  IF p_password_hash IS NULL
     OR length(p_password_hash) NOT BETWEEN 80 AND 256
     OR left(p_password_hash, 19) <> 'scrypt$1$16384$8$1$' THEN
    RAISE EXCEPTION 'Invalid PIN verifier format' USING ERRCODE = '22023';
  END IF;

  INSERT INTO private.parent_pins(user_id, password_hash)
  VALUES (p_user_id, p_password_hash)
  RETURNING version INTO v_version;

  RETURN v_version;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_parent_pin_hash(p_user_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
  SELECT p.password_hash
  FROM private.parent_pins p
  WHERE p.user_id = p_user_id;
$$;

CREATE OR REPLACE FUNCTION public.reserve_parent_pin_attempt(
  p_user_id uuid,
  p_device_id uuid
)
RETURNS TABLE(allowed boolean, retry_after_seconds integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  v_scope text;
  v_row private.parent_pin_rate_limits%ROWTYPE;
  v_now timestamptz := now();
  v_retry integer := 0;
BEGIN
  IF p_user_id IS NULL OR p_device_id IS NULL THEN
    RAISE EXCEPTION 'Invalid rate-limit context' USING ERRCODE = '22023';
  END IF;

  FOREACH v_scope IN ARRAY ARRAY['account', 'device:' || p_device_id::text] LOOP
    INSERT INTO private.parent_pin_rate_limits(user_id, scope_key)
    VALUES (p_user_id, v_scope)
    ON CONFLICT (user_id, scope_key) DO NOTHING;

    SELECT * INTO v_row
    FROM private.parent_pin_rate_limits
    WHERE user_id = p_user_id AND scope_key = v_scope
    FOR UPDATE;

    IF v_row.failure_window_started_at <= v_now - interval '30 minutes' THEN
      UPDATE private.parent_pin_rate_limits
      SET failed_attempts = 0,
          failure_window_started_at = v_now,
          next_allowed_at = NULL,
          locked_until = NULL
      WHERE user_id = p_user_id AND scope_key = v_scope;
      v_row.failed_attempts := 0;
      v_row.next_allowed_at := NULL;
      v_row.locked_until := NULL;
    END IF;

    IF v_row.request_window_started_at <= v_now - interval '5 minutes' THEN
      UPDATE private.parent_pin_rate_limits
      SET request_window_started_at = v_now, request_count = 0
      WHERE user_id = p_user_id AND scope_key = v_scope;
      v_row.request_window_started_at := v_now;
      v_row.request_count := 0;
    END IF;

    IF v_row.locked_until > v_now THEN
      v_retry := greatest(v_retry, ceil(extract(epoch FROM (v_row.locked_until - v_now))::numeric)::integer);
    ELSIF v_row.next_allowed_at > v_now THEN
      v_retry := greatest(v_retry, ceil(extract(epoch FROM (v_row.next_allowed_at - v_now))::numeric)::integer);
    ELSIF v_row.request_count >= 20 THEN
      v_retry := greatest(v_retry, ceil(extract(epoch FROM (v_row.request_window_started_at + interval '5 minutes' - v_now))::numeric)::integer);
    ELSE
      UPDATE private.parent_pin_rate_limits
      SET request_count = request_count + 1
      WHERE user_id = p_user_id AND scope_key = v_scope;
    END IF;
  END LOOP;

  allowed := v_retry = 0;
  retry_after_seconds := v_retry;
  RETURN NEXT;
END;
$$;

CREATE OR REPLACE FUNCTION public.record_parent_pin_failure(
  p_user_id uuid,
  p_device_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  v_scope text;
  v_row private.parent_pin_rate_limits%ROWTYPE;
  v_now timestamptz := now();
  v_failures integer;
  v_delay integer;
BEGIN
  IF p_user_id IS NULL OR p_device_id IS NULL THEN
    RAISE EXCEPTION 'Invalid rate-limit context' USING ERRCODE = '22023';
  END IF;

  FOREACH v_scope IN ARRAY ARRAY['account', 'device:' || p_device_id::text] LOOP
    INSERT INTO private.parent_pin_rate_limits(user_id, scope_key)
    VALUES (p_user_id, v_scope)
    ON CONFLICT (user_id, scope_key) DO NOTHING;

    SELECT * INTO v_row
    FROM private.parent_pin_rate_limits
    WHERE user_id = p_user_id AND scope_key = v_scope
    FOR UPDATE;

    v_failures := CASE
      WHEN v_row.failure_window_started_at <= v_now - interval '30 minutes' THEN 1
      ELSE v_row.failed_attempts + 1
    END;
    v_delay := CASE
      WHEN v_failures >= 4 THEN least(30, (power(2, v_failures - 3))::integer)
      ELSE 0
    END;

    UPDATE private.parent_pin_rate_limits
    SET failure_window_started_at = CASE
          WHEN failure_window_started_at <= v_now - interval '30 minutes' THEN v_now
          ELSE failure_window_started_at
        END,
        failed_attempts = v_failures,
        next_allowed_at = CASE WHEN v_failures >= 8 THEN NULL
                               WHEN v_delay > 0 THEN v_now + make_interval(secs => v_delay)
                               ELSE NULL END,
        locked_until = CASE WHEN v_failures >= 8 THEN v_now + interval '5 minutes'
                            ELSE NULL END
    WHERE user_id = p_user_id AND scope_key = v_scope;
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.record_parent_pin_success(
  p_user_id uuid,
  p_device_id uuid
)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
  UPDATE private.parent_pin_rate_limits
  SET failed_attempts = 0,
      failure_window_started_at = now(),
      next_allowed_at = NULL,
      locked_until = NULL
  WHERE user_id = p_user_id
    AND scope_key IN ('account', 'device:' || p_device_id::text);
$$;

CREATE OR REPLACE FUNCTION public.create_parent_step_up(
  p_user_id uuid,
  p_household_id uuid,
  p_device_id uuid,
  p_session_key_hash bytea,
  p_token_hash bytea
)
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  v_pin_version integer;
  v_expires timestamptz := now() + interval '5 minutes';
BEGIN
  IF p_token_hash IS NULL OR octet_length(p_token_hash) <> 32
     OR NOT private.parent_pin_context_is_valid(
       p_user_id, p_household_id, p_device_id, p_session_key_hash
     ) THEN
    RAISE EXCEPTION 'Parent authorization context is invalid' USING ERRCODE = '42501';
  END IF;

  SELECT version INTO v_pin_version
  FROM private.parent_pins
  WHERE user_id = p_user_id;

  IF v_pin_version IS NULL THEN
    RAISE EXCEPTION 'Parent PIN is not configured' USING ERRCODE = '42501';
  END IF;

  UPDATE private.parent_step_up_authorizations
  SET revoked_at = now()
  WHERE user_id = p_user_id
    AND household_id = p_household_id
    AND device_id = p_device_id
    AND session_key_hash = p_session_key_hash
    AND revoked_at IS NULL;

  INSERT INTO private.parent_step_up_authorizations(
    token_hash, user_id, household_id, device_id,
    session_key_hash, pin_version, expires_at
  )
  VALUES (
    p_token_hash, p_user_id, p_household_id, p_device_id,
    p_session_key_hash, v_pin_version, v_expires
  );

  RETURN v_expires;
END;
$$;

CREATE OR REPLACE FUNCTION public.validate_parent_step_up(
  p_user_id uuid,
  p_household_id uuid,
  p_device_id uuid,
  p_session_key_hash bytea,
  p_token_hash bytea
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
  SELECT p_token_hash IS NOT NULL
    AND octet_length(p_token_hash) = 32
    AND private.parent_pin_context_is_valid(
      p_user_id, p_household_id, p_device_id, p_session_key_hash
    )
    AND EXISTS (
      SELECT 1
      FROM private.parent_step_up_authorizations a
      JOIN private.parent_pins p ON p.user_id = a.user_id
      WHERE a.token_hash = p_token_hash
        AND a.user_id = p_user_id
        AND a.household_id = p_household_id
        AND a.device_id = p_device_id
        AND a.session_key_hash = p_session_key_hash
        AND a.pin_version = p.version
        AND a.revoked_at IS NULL
        AND a.expires_at > now()
    );
$$;

REVOKE ALL ON FUNCTION public.establish_parent_pin(uuid, uuid, uuid, bytea, text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.establish_parent_pin(uuid, uuid, uuid, bytea, text) TO service_role;
REVOKE ALL ON FUNCTION public.get_parent_pin_hash(uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_parent_pin_hash(uuid) TO service_role;
REVOKE ALL ON FUNCTION public.reserve_parent_pin_attempt(uuid, uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.reserve_parent_pin_attempt(uuid, uuid) TO service_role;
REVOKE ALL ON FUNCTION public.record_parent_pin_failure(uuid, uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.record_parent_pin_failure(uuid, uuid) TO service_role;
REVOKE ALL ON FUNCTION public.record_parent_pin_success(uuid, uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.record_parent_pin_success(uuid, uuid) TO service_role;
REVOKE ALL ON FUNCTION public.create_parent_step_up(uuid, uuid, uuid, bytea, bytea)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.create_parent_step_up(uuid, uuid, uuid, bytea, bytea) TO service_role;
REVOKE ALL ON FUNCTION public.validate_parent_step_up(uuid, uuid, uuid, bytea, bytea)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.validate_parent_step_up(uuid, uuid, uuid, bytea, bytea) TO service_role;

REVOKE ALL ON FUNCTION private.parent_pin_context_is_valid(uuid, uuid, uuid, bytea)
  FROM PUBLIC, anon, authenticated, service_role;
