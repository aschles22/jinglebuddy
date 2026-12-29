-- Issue #74: read-only catalog inventory; execute with psql, NOT pgTAP test runner.
-- Include schemas exposed by the deployed API configuration in manual review.
SELECT n.nspname AS schema_name,c.relname AS object_name,c.relkind,c.relrowsecurity AS rls_enabled,c.relforcerowsecurity AS force_rls,c.reloptions,c.relacl
FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
WHERE n.nspname IN ('public','private') AND c.relkind IN ('r','p','v','m') ORDER BY 1,2;
SELECT schemaname,tablename,policyname,roles,cmd,qual,with_check FROM pg_catalog.pg_policies WHERE schemaname IN ('public','private') ORDER BY 1,2,3;
SELECT n.nspname AS schema_name,p.proname,pg_catalog.pg_get_function_identity_arguments(p.oid) AS arguments,p.prosecdef AS security_definer,p.proconfig,p.proacl,
 has_function_privilege('anon',p.oid,'EXECUTE') AS anon_execute,has_function_privilege('authenticated',p.oid,'EXECUTE') AS authenticated_execute,has_function_privilege('service_role',p.oid,'EXECUTE') AS service_execute
FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN ('public','private') ORDER BY 1,2,3;
SELECT nspname,nspacl,has_schema_privilege('anon',oid,'USAGE') AS anon_usage,has_schema_privilege('authenticated',oid,'USAGE') AS authenticated_usage FROM pg_catalog.pg_namespace WHERE nspname IN ('public','private');
SELECT d.defaclrole::regrole AS grant_owner,COALESCE(n.nspname,'(all schemas)') AS schema_name,d.defaclobjtype,d.defaclacl FROM pg_catalog.pg_default_acl d LEFT JOIN pg_catalog.pg_namespace n ON n.oid=d.defaclnamespace ORDER BY 1,2,3;
SELECT rolname,rolbypassrls,rolsuper FROM pg_catalog.pg_roles WHERE rolname IN ('anon','authenticated','service_role','postgres');
