-- Issue #75 Slice 4: server-enforced adult session and household-device credential lifecycle.
-- Local-only migration. No hosted Supabase changes.

CREATE TABLE private.adult_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  session_key_hash bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_activity_at timestamptz NOT NULL DEFAULT now(),
  absolute_expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  CONSTRAINT adult_sessions_hash_length CHECK (octet_length(session_key_hash) = 32),
  CONSTRAINT adult_sessions_absolute_after_create CHECK (absolute_expires_at > created_at)
);

CREATE UNIQUE INDEX adult_sessions_session_key_hash_uidx ON private.adult_sessions (session_key_hash);
CREATE INDEX adult_sessions_user_id_idx ON private.adult_sessions (user_id);
CREATE INDEX adult_sessions_active_user_idx ON private.adult_sessions (user_id) WHERE revoked_at IS NULL;

REVOKE ALL ON TABLE private.adult_sessions FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION private.require_authenticated_user_id()
RETURNS uuid LANGUAGE plpgsql STABLE SET search_path = pg_catalog AS $$
DECLARE uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;
  RETURN uid;
END;
$$;
REVOKE ALL ON FUNCTION private.require_authenticated_user_id() FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION private.register_adult_session(p_session_key_hash bytea)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE uid uuid; new_id uuid;
BEGIN
  uid := private.require_authenticated_user_id();
  IF p_session_key_hash IS NULL OR octet_length(p_session_key_hash) <> 32 THEN
    RAISE EXCEPTION 'Invalid session key hash' USING ERRCODE = '22023';
  END IF;
  INSERT INTO private.adult_sessions (user_id, session_key_hash, created_at, last_activity_at, absolute_expires_at)
  VALUES (uid, p_session_key_hash, now(), now(), now() + interval '7 days')
  RETURNING id INTO new_id;
  RETURN new_id;
END;
$$;
REVOKE ALL ON FUNCTION private.register_adult_session(bytea) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION private.validate_adult_session(p_session_key_hash bytea, p_touch boolean DEFAULT true)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE uid uuid; row_user_id uuid; row_last_activity timestamptz; row_absolute timestamptz; row_revoked timestamptz;
BEGIN
  uid := private.require_authenticated_user_id();
  IF p_session_key_hash IS NULL OR octet_length(p_session_key_hash) <> 32 THEN RETURN false; END IF;
  SELECT s.user_id, s.last_activity_at, s.absolute_expires_at, s.revoked_at
  INTO row_user_id, row_last_activity, row_absolute, row_revoked
  FROM private.adult_sessions AS s WHERE s.session_key_hash = p_session_key_hash FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  IF row_user_id IS DISTINCT FROM uid THEN RETURN false; END IF;
  IF row_revoked IS NOT NULL THEN RETURN false; END IF;
  IF row_absolute <= now() THEN RETURN false; END IF;
  IF row_last_activity + interval '12 hours' <= now() THEN RETURN false; END IF;
  IF p_touch THEN
    UPDATE private.adult_sessions SET last_activity_at = now()
    WHERE session_key_hash = p_session_key_hash AND revoked_at IS NULL
      AND absolute_expires_at > now() AND last_activity_at + interval '12 hours' > now();
  END IF;
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION private.validate_adult_session(bytea, boolean) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION private.revoke_all_adult_sessions_for_caller()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE uid uuid; revoked_count integer;
BEGIN
  uid := private.require_authenticated_user_id();
  UPDATE private.adult_sessions SET revoked_at = now() WHERE user_id = uid AND revoked_at IS NULL;
  GET DIAGNOSTICS revoked_count = ROW_COUNT;
  RETURN revoked_count;
END;
$$;
REVOKE ALL ON FUNCTION private.revoke_all_adult_sessions_for_caller() FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION private.revoke_adult_session(p_session_key_hash bytea)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE uid uuid; updated integer;
BEGIN
  uid := private.require_authenticated_user_id();
  IF p_session_key_hash IS NULL OR octet_length(p_session_key_hash) <> 32 THEN RETURN false; END IF;
  UPDATE private.adult_sessions SET revoked_at = now()
  WHERE session_key_hash = p_session_key_hash AND user_id = uid AND revoked_at IS NULL;
  GET DIAGNOSTICS updated = ROW_COUNT;
  RETURN updated > 0;
END;
$$;
REVOKE ALL ON FUNCTION private.revoke_adult_session(bytea) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION private.validate_device_credential(p_credential_hash bytea)
RETURNS TABLE (device_id uuid, household_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  IF p_credential_hash IS NULL OR octet_length(p_credential_hash) <> 32 THEN RETURN; END IF;
  RETURN QUERY
  SELECT d.id, d.household_id FROM public.household_devices AS d
  WHERE d.credential_hash = p_credential_hash AND d.revoked_at IS NULL
    AND d.rolling_expires_at > now() AND d.absolute_expires_at > now()
  LIMIT 1;
END;
$$;
REVOKE ALL ON FUNCTION private.validate_device_credential(bytea) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION private.revoke_household_device(p_device_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE uid uuid; target_household uuid; membership_ok boolean; updated integer;
BEGIN
  uid := private.require_authenticated_user_id();
  IF p_device_id IS NULL THEN RETURN false; END IF;
  SELECT d.household_id INTO target_household FROM public.household_devices AS d
  WHERE d.id = p_device_id AND d.revoked_at IS NULL;
  IF target_household IS NULL THEN RETURN false; END IF;
  SELECT EXISTS (
    SELECT 1 FROM public.household_members AS m
    WHERE m.household_id = target_household AND m.user_id = uid AND m.status = 'active'
  ) INTO membership_ok;
  IF NOT membership_ok THEN RETURN false; END IF;
  UPDATE public.household_devices SET revoked_at = now(), revoked_by_user_id = uid
  WHERE id = p_device_id AND revoked_at IS NULL;
  GET DIAGNOSTICS updated = ROW_COUNT;
  RETURN updated > 0;
END;
$$;
REVOKE ALL ON FUNCTION private.revoke_household_device(uuid) FROM PUBLIC, anon, authenticated, service_role;

REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.register_adult_session(p_session_key_hash bytea)
RETURNS uuid LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, private AS $$
  SELECT private.register_adult_session(p_session_key_hash);
$$;
REVOKE ALL ON FUNCTION public.register_adult_session(bytea) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.register_adult_session(bytea) TO authenticated;

CREATE FUNCTION public.validate_adult_session(p_session_key_hash bytea, p_touch boolean DEFAULT true)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, private AS $$
  SELECT private.validate_adult_session(p_session_key_hash, p_touch);
$$;
REVOKE ALL ON FUNCTION public.validate_adult_session(bytea, boolean) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.validate_adult_session(bytea, boolean) TO authenticated;

CREATE FUNCTION public.revoke_all_adult_sessions_for_caller()
RETURNS integer LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, private AS $$
  SELECT private.revoke_all_adult_sessions_for_caller();
$$;
REVOKE ALL ON FUNCTION public.revoke_all_adult_sessions_for_caller() FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.revoke_all_adult_sessions_for_caller() TO authenticated;

CREATE FUNCTION public.revoke_adult_session(p_session_key_hash bytea)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, private AS $$
  SELECT private.revoke_adult_session(p_session_key_hash);
$$;
REVOKE ALL ON FUNCTION public.revoke_adult_session(bytea) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.revoke_adult_session(bytea) TO authenticated;

CREATE FUNCTION public.validate_device_credential(p_credential_hash bytea)
RETURNS TABLE (device_id uuid, household_id uuid)
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, private AS $$
  SELECT * FROM private.validate_device_credential(p_credential_hash);
$$;
REVOKE ALL ON FUNCTION public.validate_device_credential(bytea) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.validate_device_credential(bytea) TO authenticated;

CREATE FUNCTION public.revoke_household_device(p_device_id uuid)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, private AS $$
  SELECT private.revoke_household_device(p_device_id);
$$;
REVOKE ALL ON FUNCTION public.revoke_household_device(uuid) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.revoke_household_device(uuid) TO authenticated;
