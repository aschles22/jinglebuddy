BEGIN;
SELECT plan(6);

SELECT has_table('private', 'household_security_events', 'security event table exists');
SELECT has_table('private', 'household_notifications', 'notification table exists');
SELECT ok(NOT has_table_privilege('authenticated', 'private.household_security_events', 'SELECT'), 'authenticated cannot read security events');
SELECT ok(NOT has_table_privilege('anon', 'private.household_notifications', 'SELECT'), 'anon cannot read notifications');
SELECT ok(has_function_privilege('service_role', 'public.list_household_notifications(uuid,uuid)', 'EXECUTE'), 'service_role can list notifications');
SELECT ok(NOT has_function_privilege('authenticated', 'public.list_household_notifications(uuid,uuid)', 'EXECUTE'), 'authenticated cannot list notifications directly');

SELECT * FROM finish();
ROLLBACK;
