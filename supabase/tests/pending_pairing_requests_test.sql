BEGIN;
SELECT plan(4);

SELECT has_function('public', 'list_household_pairing_requests', ARRAY['uuid','bytea','uuid'], 'household pairing request list RPC exists');
SELECT has_function('public', 'bind_pending_pairing_request_household', ARRAY['uuid','uuid'], 'pending pairing household bind RPC exists');
SELECT ok(
  NOT has_function_privilege('authenticated', 'public.list_household_pairing_requests(uuid,bytea,uuid)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.list_household_pairing_requests(uuid,bytea,uuid)', 'EXECUTE'),
  'pairing request list is service_role only'
);
SELECT ok(
  NOT has_function_privilege('authenticated', 'public.bind_pending_pairing_request_household(uuid,uuid)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.bind_pending_pairing_request_household(uuid,uuid)', 'EXECUTE'),
  'pairing household bind is service_role only'
);

SELECT * FROM finish();
ROLLBACK;
