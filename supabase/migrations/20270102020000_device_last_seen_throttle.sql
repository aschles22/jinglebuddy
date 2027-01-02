-- Throttle device last-seen writes. Validation still extends rolling expiry
-- at most once every five minutes. Revocation remains immediate.
-- Local/synthetic only.

CREATE OR REPLACE FUNCTION private.validate_device_credential(p_credential_hash bytea)
RETURNS TABLE (device_id uuid, household_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  found_id uuid;
  found_household uuid;
  found_absolute timestamptz;
  found_last_seen timestamptz;
  rolling_window interval := interval '30 days';
  seen_throttle interval := interval '5 minutes';
BEGIN
  IF p_credential_hash IS NULL OR octet_length(p_credential_hash) <> 32 THEN
    RETURN;
  END IF;

  SELECT d.id, d.household_id, d.absolute_expires_at, d.last_seen_at
  INTO found_id, found_household, found_absolute, found_last_seen
  FROM public.household_devices AS d
  WHERE d.credential_hash = p_credential_hash
    AND d.revoked_at IS NULL
    AND d.rolling_expires_at > now()
    AND d.absolute_expires_at > now()
  FOR UPDATE
  LIMIT 1;

  IF found_id IS NULL THEN
    RETURN;
  END IF;

  IF found_last_seen IS NULL OR found_last_seen <= now() - seen_throttle THEN
    UPDATE public.household_devices
    SET
      last_seen_at = now(),
      rolling_expires_at = LEAST(now() + rolling_window, found_absolute)
    WHERE id = found_id
      AND revoked_at IS NULL;
  END IF;

  device_id := found_id;
  household_id := found_household;
  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION private.validate_device_credential(bytea)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.validate_parent_device_credential(p_credential_hash bytea)
RETURNS TABLE(device_id uuid, household_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog
AS $$
DECLARE
  found_id uuid;
  found_household uuid;
  found_absolute timestamptz;
  found_last_seen timestamptz;
BEGIN
  IF p_credential_hash IS NULL OR octet_length(p_credential_hash) <> 32 THEN
    RETURN;
  END IF;

  SELECT d.id, d.household_id, d.absolute_expires_at, d.last_seen_at
  INTO found_id, found_household, found_absolute, found_last_seen
  FROM public.household_devices d
  WHERE d.credential_hash = p_credential_hash
    AND d.intended_mode = 'parent'
    AND d.revoked_at IS NULL
    AND d.rolling_expires_at > now()
    AND d.absolute_expires_at > now()
  LIMIT 1
  FOR UPDATE;

  IF found_id IS NULL THEN RETURN; END IF;

  IF found_last_seen IS NULL OR found_last_seen <= now() - interval '5 minutes' THEN
    UPDATE public.household_devices
    SET last_seen_at = now(),
        rolling_expires_at = LEAST(now() + interval '30 days', found_absolute)
    WHERE id = found_id AND revoked_at IS NULL;
  END IF;

  device_id := found_id;
  household_id := found_household;
  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION private.validate_parent_device_credential(bytea)
  FROM PUBLIC, anon, authenticated, service_role;
