-- Issue #74: pgTAP assertions for application privilege boundaries.
-- Run on local disposable Supabase stack. No production changes.
BEGIN;
SELECT plan(12);

SELECT is((SELECT count(*)::integer FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind IN ('r','p') AND c.relname IN ('households','household_members','child_profiles','household_devices','missions','mission_submissions','points_ledger','household_unlocks') AND c.relrowsecurity),8,'all eight application tables have RLS');
SELECT is((SELECT count(*)::integer FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind IN ('r','p') AND c.relname IN ('households','household_members','child_profiles','household_devices','missions','mission_submissions','points_ledger','household_unlocks')),8,'all eight expected application tables exist');
SELECT is((SELECT count(*)::integer FROM pg_catalog.pg_policies WHERE schemaname='public' AND tablename IN ('households','household_members','child_profiles','household_devices','missions','mission_submissions','points_ledger','household_unlocks') AND cmd='SELECT'),7,'seven explicit SELECT policies');
SELECT is((SELECT count(*)::integer FROM pg_catalog.pg_policies WHERE schemaname='public' AND tablename IN ('households','household_members','child_profiles','household_devices','missions','mission_submissions','points_ledger','household_unlocks') AND cmd <> 'SELECT'),0,'no client write policies');
SELECT is((SELECT count(*)::integer FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind IN ('v','m')),0,'no public views or materialized views in approved baseline');
SELECT is((SELECT count(*)::integer FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public'),0,'no public functions or RPC candidates in approved baseline');
SELECT is((SELECT count(*)::integer FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='private' AND p.proname IN ('validate_household_time_zone','prevent_submission_child_change','prevent_points_ledger_update')),3,'three expected private trigger functions');
SELECT is((SELECT count(*)::integer FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='private' AND p.prosecdef),0,'no private SECURITY DEFINER functions');
SELECT is((SELECT count(*)::integer FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='private' AND p.proname IN ('validate_household_time_zone','prevent_submission_child_change','prevent_points_ledger_update') AND (has_function_privilege('anon',p.oid,'EXECUTE') OR has_function_privilege('authenticated',p.oid,'EXECUTE'))),0,'client roles cannot execute private triggers');
SELECT ok(NOT has_schema_privilege('anon','private','USAGE') AND NOT has_schema_privilege('authenticated','private','USAGE'),'private schema not usable by client roles');
SELECT is((SELECT count(*)::integer FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname IN ('households','household_members','child_profiles','household_devices','missions','mission_submissions','points_ledger','household_unlocks') AND (has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE') OR has_table_privilege('authenticated',c.oid,'INSERT,UPDATE,DELETE'))),0,'no anonymous CRUD or authenticated writes');
SELECT ok(NOT has_table_privilege('authenticated','public.household_devices','SELECT'),'device table remains server-only');
SELECT * FROM finish();
ROLLBACK;
