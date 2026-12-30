-- Issue #74: exercise denied SQL operations under client database roles.
-- These tests verify the GRANT boundary, not HTTP handlers or Kid Mode behavior.
BEGIN;
SELECT plan(30);

SET LOCAL ROLE anon;
SELECT throws_ok('SELECT * FROM public.households', '42501', NULL, 'anon cannot query households');
SELECT throws_ok('SELECT * FROM public.household_members', '42501', NULL, 'anon cannot query household_members');
SELECT throws_ok('SELECT * FROM public.child_profiles', '42501', NULL, 'anon cannot query child_profiles');
SELECT throws_ok('SELECT * FROM public.missions', '42501', NULL, 'anon cannot query missions');
SELECT throws_ok('SELECT * FROM public.mission_submissions', '42501', NULL, 'anon cannot query mission_submissions');
SELECT throws_ok('SELECT * FROM public.points_ledger', '42501', NULL, 'anon cannot query points_ledger');
SELECT throws_ok('SELECT * FROM public.household_unlocks', '42501', NULL, 'anon cannot query household_unlocks');
SELECT throws_ok('SELECT * FROM public.household_devices', '42501', NULL, 'anon cannot query household_devices');
RESET ROLE;

SET LOCAL ROLE authenticated;
-- The authenticated database role represents an adult client connection.
-- It does not itself prove household membership; RLS tests cover row scope.
SELECT throws_ok('INSERT INTO public.households DEFAULT VALUES', '42501', NULL, 'authenticated cannot INSERT households');
SELECT throws_ok('UPDATE public.households SET id = id WHERE false', '42501', NULL, 'authenticated cannot UPDATE households');
SELECT throws_ok('DELETE FROM public.households WHERE false', '42501', NULL, 'authenticated cannot DELETE households');
SELECT throws_ok('INSERT INTO public.household_members DEFAULT VALUES', '42501', NULL, 'authenticated cannot INSERT household_members');
SELECT throws_ok('UPDATE public.household_members SET id = id WHERE false', '42501', NULL, 'authenticated cannot UPDATE household_members');
SELECT throws_ok('DELETE FROM public.household_members WHERE false', '42501', NULL, 'authenticated cannot DELETE household_members');
SELECT throws_ok('INSERT INTO public.child_profiles DEFAULT VALUES', '42501', NULL, 'authenticated cannot INSERT child_profiles');
SELECT throws_ok('UPDATE public.child_profiles SET id = id WHERE false', '42501', NULL, 'authenticated cannot UPDATE child_profiles');
SELECT throws_ok('DELETE FROM public.child_profiles WHERE false', '42501', NULL, 'authenticated cannot DELETE child_profiles');
SELECT throws_ok('INSERT INTO public.missions DEFAULT VALUES', '42501', NULL, 'authenticated cannot INSERT missions');
SELECT throws_ok('UPDATE public.missions SET id = id WHERE false', '42501', NULL, 'authenticated cannot UPDATE missions');
SELECT throws_ok('DELETE FROM public.missions WHERE false', '42501', NULL, 'authenticated cannot DELETE missions');
SELECT throws_ok('INSERT INTO public.mission_submissions DEFAULT VALUES', '42501', NULL, 'authenticated cannot INSERT mission_submissions');
SELECT throws_ok('UPDATE public.mission_submissions SET id = id WHERE false', '42501', NULL, 'authenticated cannot UPDATE mission_submissions');
SELECT throws_ok('DELETE FROM public.mission_submissions WHERE false', '42501', NULL, 'authenticated cannot DELETE mission_submissions');
SELECT throws_ok('INSERT INTO public.points_ledger DEFAULT VALUES', '42501', NULL, 'authenticated cannot INSERT points_ledger');
SELECT throws_ok('UPDATE public.points_ledger SET id = id WHERE false', '42501', NULL, 'authenticated cannot UPDATE points_ledger');
SELECT throws_ok('DELETE FROM public.points_ledger WHERE false', '42501', NULL, 'authenticated cannot DELETE points_ledger');
SELECT throws_ok('INSERT INTO public.household_unlocks DEFAULT VALUES', '42501', NULL, 'authenticated cannot INSERT household_unlocks');
SELECT throws_ok('UPDATE public.household_unlocks SET id = id WHERE false', '42501', NULL, 'authenticated cannot UPDATE household_unlocks');
SELECT throws_ok('DELETE FROM public.household_unlocks WHERE false', '42501', NULL, 'authenticated cannot DELETE household_unlocks');
SELECT throws_ok('SELECT * FROM public.household_devices', '42501', NULL, 'authenticated cannot query household_devices');
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
