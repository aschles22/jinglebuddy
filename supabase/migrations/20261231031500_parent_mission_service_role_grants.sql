-- Parent mission endpoints use the service-role client after adult session,
-- membership, and parent-device checks. The initial schema revoked table
-- privileges from service_role, so those handlers currently fail closed with
-- 503 even for an authorized parent. Grant only the operations those handlers
-- already perform. Client roles remain unchanged. Local/synthetic only.

GRANT SELECT, INSERT, UPDATE ON TABLE public.missions TO service_role;
GRANT SELECT ON TABLE public.child_profiles TO service_role;
GRANT SELECT, UPDATE ON TABLE public.mission_submissions TO service_role;
GRANT SELECT, INSERT ON TABLE public.points_ledger TO service_role;
