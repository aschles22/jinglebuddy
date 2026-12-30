-- Issue #119: adult parent PIN/recovery endpoints require parent-mode devices.
-- A Kid Mode device credential is never sufficient to initiate or approve recovery.

CREATE OR REPLACE FUNCTION private.validate_parent_device_credential(p_credential_hash bytea)
RETURNS TABLE(device_id uuid, household_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog
AS $$
DECLARE
  found_id uuid;
  found_household uuid;
  found_absolute timestamptz;
BEGIN
  IF p_credential_hash IS NULL OR octet_length(p_credential_hash) <> 32 THEN
    RETURN;
  END IF;

  SELECT d.id, d.household_id, d.absolute_expires_at
  INTO found_id, found_household, found_absolute
  FROM public.household_devices d
  WHERE d.credential_hash = p_credential_hash
    AND d.intended_mode = 'parent'
    AND d.revoked_at IS NULL
    AND d.rolling_expires_at > now()
    AND d.absolute_expires_at > now()
  LIMIT 1
  FOR UPDATE;

  IF found_id IS NULL THEN RETURN; END IF;

  UPDATE public.household_devices
  SET last_seen_at = now(),
      rolling_expires_at = LEAST(now() + interval '30 days', found_absolute)
  WHERE id = found_id AND revoked_at IS NULL;

  device_id := found_id;
  household_id := found_household;
  RETURN NEXT;
END;
$$;
REVOKE ALL ON FUNCTION private.validate_parent_device_credential(bytea)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.validate_parent_device_credential_server(p_credential_hash bytea)
RETURNS TABLE(device_id uuid, household_id uuid)
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, private
AS $$
  SELECT * FROM private.validate_parent_device_credential(p_credential_hash);
$$;
REVOKE ALL ON FUNCTION public.validate_parent_device_credential_server(bytea)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.validate_parent_device_credential_server(bytea)
  TO service_role;
