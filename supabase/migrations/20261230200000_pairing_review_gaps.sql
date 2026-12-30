-- PR #121 A-C/F follow-up. Local/synthetic only; no hosted changes.
ALTER TABLE private.device_pairing_requests ADD COLUMN installation_hash bytea
  CHECK (installation_hash IS NULL OR octet_length(installation_hash)=32);
CREATE INDEX device_pairing_requests_installation_pending_idx
  ON private.device_pairing_requests(installation_hash)
  WHERE installation_hash IS NOT NULL AND claimed_at IS NULL AND cancelled_at IS NULL;

CREATE OR REPLACE FUNCTION private.create_device_pairing_request(
 p_token_hash bytea,p_intended_mode text,p_display_name text,p_rate_bucket_hash bytea,p_installation_hash bytea
) RETURNS TABLE(request_id uuid,expires_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,private AS $$
DECLARE created_request_id uuid; created_expires_at timestamptz;
BEGIN
 IF p_installation_hash IS NULL OR octet_length(p_installation_hash)<>32 THEN
  RAISE EXCEPTION 'Valid installation identity required' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(encode(p_installation_hash,'hex'),0));
 UPDATE private.device_pairing_requests SET cancelled_at=now()
  WHERE installation_hash=p_installation_hash AND claimed_at IS NULL AND cancelled_at IS NULL;
 SELECT created.request_id,created.expires_at INTO created_request_id,created_expires_at
  FROM private.create_device_pairing_request(p_token_hash,p_intended_mode,p_display_name,p_rate_bucket_hash) AS created;
 UPDATE private.device_pairing_requests SET installation_hash=p_installation_hash WHERE id=created_request_id;
 request_id:=created_request_id; expires_at:=created_expires_at; RETURN NEXT;
END $$;
REVOKE ALL ON FUNCTION private.create_device_pairing_request(bytea,text,text,bytea,bytea) FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.create_device_pairing_request(
 p_token_hash bytea,p_intended_mode text,p_display_name text,p_rate_bucket_hash bytea,p_installation_hash bytea
) RETURNS TABLE(request_id uuid,expires_at timestamptz)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,private AS $$
 SELECT * FROM private.create_device_pairing_request(p_token_hash,p_intended_mode,p_display_name,p_rate_bucket_hash,p_installation_hash);
$$;
REVOKE ALL ON FUNCTION public.create_device_pairing_request(bytea,text,text,bytea,bytea) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.create_device_pairing_request(bytea,text,text,bytea,bytea) TO service_role;

CREATE OR REPLACE FUNCTION private.revoke_device_after_failed_claim(p_device_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN UPDATE public.household_devices SET revoked_at=now() WHERE id=p_device_id AND revoked_at IS NULL; RETURN FOUND; END $$;
REVOKE ALL ON FUNCTION private.revoke_device_after_failed_claim(uuid) FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.revoke_device_after_failed_claim(p_device_id uuid)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,private AS $$
 SELECT private.revoke_device_after_failed_claim(p_device_id);
$$;
REVOKE ALL ON FUNCTION public.revoke_device_after_failed_claim(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_device_after_failed_claim(uuid) TO service_role;

CREATE OR REPLACE FUNCTION private.validate_kid_device_credential(p_credential_hash bytea)
RETURNS TABLE(device_id uuid,household_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF p_credential_hash IS NULL OR octet_length(p_credential_hash)<>32 OR NOT EXISTS(
  SELECT 1 FROM public.household_devices d WHERE d.credential_hash=p_credential_hash AND d.intended_mode='kid'
   AND d.revoked_at IS NULL AND d.rolling_expires_at>now() AND d.absolute_expires_at>now()
 ) THEN RETURN; END IF;
 RETURN QUERY SELECT v.device_id,v.household_id FROM private.validate_device_credential(p_credential_hash) v;
END $$;
REVOKE ALL ON FUNCTION private.validate_kid_device_credential(bytea) FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.validate_kid_device_credential_server(p_credential_hash bytea)
RETURNS TABLE(device_id uuid,household_id uuid)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,private AS $$
 SELECT * FROM private.validate_kid_device_credential(p_credential_hash);
$$;
REVOKE ALL ON FUNCTION public.validate_kid_device_credential_server(bytea) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.validate_kid_device_credential_server(bytea) TO service_role;

CREATE OR REPLACE FUNCTION private.rename_household_device(
 p_user_id uuid,p_session_key_hash bytea,p_household_id uuid,p_device_id uuid,p_display_name text
) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE changed integer; now_ts timestamptz:=now();
BEGIN
 IF p_user_id IS NULL OR p_session_key_hash IS NULL OR octet_length(p_session_key_hash)<>32 OR p_household_id IS NULL
  OR p_device_id IS NULL OR p_display_name IS NULL OR length(btrim(p_display_name)) NOT BETWEEN 1 AND 80 THEN RETURN false; END IF;
 IF NOT EXISTS(SELECT 1 FROM private.adult_sessions s WHERE s.user_id=p_user_id AND s.session_key_hash=p_session_key_hash
   AND s.revoked_at IS NULL AND s.absolute_expires_at>now_ts AND s.last_activity_at+interval '12 hours'>now_ts)
  OR NOT EXISTS(SELECT 1 FROM public.household_members m WHERE m.user_id=p_user_id AND m.household_id=p_household_id AND m.status='active')
 THEN RETURN false; END IF;
 UPDATE public.household_devices SET display_name=btrim(p_display_name) WHERE id=p_device_id AND household_id=p_household_id AND revoked_at IS NULL;
 GET DIAGNOSTICS changed=ROW_COUNT; RETURN changed=1;
END $$;
REVOKE ALL ON FUNCTION private.rename_household_device(uuid,bytea,uuid,uuid,text) FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.rename_household_device(
 p_user_id uuid,p_session_key_hash bytea,p_household_id uuid,p_device_id uuid,p_display_name text
) RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,private AS $$
 SELECT private.rename_household_device(p_user_id,p_session_key_hash,p_household_id,p_device_id,p_display_name);
$$;
REVOKE ALL ON FUNCTION public.rename_household_device(uuid,bytea,uuid,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.rename_household_device(uuid,bytea,uuid,uuid,text) TO service_role;
