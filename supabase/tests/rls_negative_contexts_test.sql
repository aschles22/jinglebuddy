-- Issue #74: independent database-level negative tests. No HTTP/API assertions.
BEGIN;
SELECT plan(24);

-- Synthetic data only, rolled back after assertions.
INSERT INTO auth.users (id, aud, role, email) VALUES
('11000000-0000-0000-0000-000000000001','authenticated','authenticated','negative-a@example.invalid'),
('11000000-0000-0000-0000-000000000002','authenticated','authenticated','negative-b@example.invalid'),
('11000000-0000-0000-0000-000000000003','authenticated','authenticated','negative-revoked@example.invalid');
INSERT INTO public.households(id,time_zone) VALUES
('21000000-0000-0000-0000-000000000001','America/New_York'),
('21000000-0000-0000-0000-000000000002','America/Chicago');
INSERT INTO public.household_members(id,household_id,user_id,status,revoked_at) VALUES
('31000000-0000-0000-0000-000000000001','21000000-0000-0000-0000-000000000001','11000000-0000-0000-0000-000000000001','active',NULL),
('31000000-0000-0000-0000-000000000002','21000000-0000-0000-0000-000000000002','11000000-0000-0000-0000-000000000002','active',NULL),
('31000000-0000-0000-0000-000000000003','21000000-0000-0000-0000-000000000001','11000000-0000-0000-0000-000000000003','revoked',now());
INSERT INTO public.child_profiles(id,household_id,nickname,avatar_key) VALUES
('41000000-0000-0000-0000-000000000001','21000000-0000-0000-0000-000000000001','Sample A','avatar-a'),
('41000000-0000-0000-0000-000000000002','21000000-0000-0000-0000-000000000002','Sample B','avatar-b');
INSERT INTO public.missions(id,household_id,assigned_child_id,title,points) VALUES
('51000000-0000-0000-0000-000000000001','21000000-0000-0000-0000-000000000001','41000000-0000-0000-0000-000000000001','Sample mission A',10),
('51000000-0000-0000-0000-000000000002','21000000-0000-0000-0000-000000000002','41000000-0000-0000-0000-000000000002','Sample mission B',10);
INSERT INTO public.mission_submissions(id,household_id,mission_id,child_id,cycle_number) VALUES
('61000000-0000-0000-0000-000000000001','21000000-0000-0000-0000-000000000001','51000000-0000-0000-0000-000000000001','41000000-0000-0000-0000-000000000001',1),
('61000000-0000-0000-0000-000000000002','21000000-0000-0000-0000-000000000002','51000000-0000-0000-0000-000000000002','41000000-0000-0000-0000-000000000002',1);
INSERT INTO public.points_ledger(id,household_id,child_id,submission_id,points_awarded) VALUES
('71000000-0000-0000-0000-000000000001','21000000-0000-0000-0000-000000000001','41000000-0000-0000-0000-000000000001','61000000-0000-0000-0000-000000000001',10),
('71000000-0000-0000-0000-000000000002','21000000-0000-0000-0000-000000000002','41000000-0000-0000-0000-000000000002','61000000-0000-0000-0000-000000000002',10);
INSERT INTO public.household_unlocks(id,household_id,location_key,qualifying_points,threshold_points) VALUES
('81000000-0000-0000-0000-000000000001','21000000-0000-0000-0000-000000000001','forest',10,10),
('81000000-0000-0000-0000-000000000002','21000000-0000-0000-0000-000000000002','forest',10,10);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','11000000-0000-0000-0000-000000000001',true);
-- Forged foreign identifiers must never reveal rows even with explicit filters.
SELECT is((SELECT count(*)::int FROM public.households WHERE id='21000000-0000-0000-0000-000000000002'),0,'foreign household ID hidden');
SELECT is((SELECT count(*)::int FROM public.household_members WHERE id='31000000-0000-0000-0000-000000000002'),0,'foreign membership ID hidden');
SELECT is((SELECT count(*)::int FROM public.child_profiles WHERE id='41000000-0000-0000-0000-000000000002'),0,'foreign child ID hidden');
SELECT is((SELECT count(*)::int FROM public.missions WHERE id='51000000-0000-0000-0000-000000000002'),0,'foreign mission ID hidden');
SELECT is((SELECT count(*)::int FROM public.mission_submissions WHERE id='61000000-0000-0000-0000-000000000002'),0,'foreign submission ID hidden');
SELECT is((SELECT count(*)::int FROM public.points_ledger WHERE id='71000000-0000-0000-0000-000000000002'),0,'foreign ledger ID hidden');
SELECT is((SELECT count(*)::int FROM public.household_unlocks WHERE id='81000000-0000-0000-0000-000000000002'),0,'foreign unlock ID hidden');
SELECT is((SELECT count(*)::int FROM public.child_profiles WHERE household_id='21000000-0000-0000-0000-000000000002'),0,'forged household filter does not reveal children');
SELECT is((SELECT count(*)::int FROM public.missions WHERE assigned_child_id='41000000-0000-0000-0000-000000000002'),0,'forged child filter does not reveal missions');
SELECT is((SELECT count(*)::int FROM public.missions WHERE id='51000000-0000-0000-0000-000000000001'),1,'own mission remains visible');
RESET ROLE;

-- A revoked membership does not authorize any household reads.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','11000000-0000-0000-0000-000000000003',true);
SELECT is((SELECT count(*)::int FROM public.households),0,'revoked member sees no households');
SELECT is((SELECT count(*)::int FROM public.household_members),0,'revoked member sees no membership');
SELECT is((SELECT count(*)::int FROM public.child_profiles),0,'revoked member sees no children');
SELECT is((SELECT count(*)::int FROM public.missions),0,'revoked member sees no missions');
SELECT is((SELECT count(*)::int FROM public.mission_submissions),0,'revoked member sees no submissions');
SELECT is((SELECT count(*)::int FROM public.points_ledger),0,'revoked member sees no ledger');
SELECT is((SELECT count(*)::int FROM public.household_unlocks),0,'revoked member sees no unlocks');
RESET ROLE;

-- Missing and unrecognized subject must fail closed, not inherit earlier identity.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','',true);
SELECT is((SELECT count(*)::int FROM public.households),0,'missing subject sees no households');
SELECT is((SELECT count(*)::int FROM public.child_profiles),0,'missing subject sees no children');
SELECT is((SELECT count(*)::int FROM public.missions),0,'missing subject sees no missions');
SELECT set_config('request.jwt.claim.sub','11000000-0000-0000-0000-000000000099',true);
SELECT is((SELECT count(*)::int FROM public.households),0,'unknown subject sees no households');
SELECT is((SELECT count(*)::int FROM public.child_profiles),0,'unknown subject sees no children');
SELECT is((SELECT count(*)::int FROM public.missions),0,'unknown subject sees no missions');
RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
