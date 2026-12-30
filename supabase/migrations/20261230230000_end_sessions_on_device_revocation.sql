-- Revoking a device also ends the adult sessions bound to it, so a lost or
-- stolen device does not stay signed in. A trigger covers every revoke path.
-- Local / synthetic only. No hosted changes.

CREATE FUNCTION private.end_sessions_for_revoked_device()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog
AS $$
BEGIN
  UPDATE private.adult_sessions
  SET revoked_at = now()
  WHERE device_id = NEW.id AND revoked_at IS NULL;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.end_sessions_for_revoked_device()
  FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER household_devices_end_sessions_on_revoke
AFTER UPDATE OF revoked_at ON public.household_devices
FOR EACH ROW
WHEN (OLD.revoked_at IS NULL AND NEW.revoked_at IS NOT NULL)
EXECUTE FUNCTION private.end_sessions_for_revoked_device();
