-- JingleBuddy RLS authorization baseline.
-- Authenticated adults receive SELECT-only access to seven approved tables.
-- All application writes remain behind operation-specific server endpoints.
-- household_devices remains server-only.

BEGIN;

-- Keep the client privilege boundary explicit.
REVOKE ALL ON TABLE
  public.households,
  public.household_members,
  public.child_profiles,
  public.missions,
  public.mission_submissions,
  public.points_ledger,
  public.household_unlocks,
  public.household_devices
FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE
  public.households,
  public.household_members,
  public.child_profiles,
  public.missions,
  public.mission_submissions,
  public.points_ledger,
  public.household_unlocks
TO authenticated;

-- A user can inspect only their own current active membership episode.
CREATE POLICY household_members_select_own_active
ON public.household_members
FOR SELECT
TO authenticated
USING (
  user_id = (SELECT auth.uid())
  AND status = 'active'
);

-- Household-scoped data is visible only while the caller has an active
-- membership in that same household. The membership lookup is non-recursive:
-- household_members' own policy exposes the caller's active row only.
CREATE POLICY households_select_active_member
ON public.households
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.household_members AS hm
    WHERE hm.household_id = households.id
      AND hm.user_id = (SELECT auth.uid())
      AND hm.status = 'active'
  )
);

CREATE POLICY child_profiles_select_active_member
ON public.child_profiles
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.household_members AS hm
    WHERE hm.household_id = child_profiles.household_id
      AND hm.user_id = (SELECT auth.uid())
      AND hm.status = 'active'
  )
);

CREATE POLICY missions_select_active_member
ON public.missions
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.household_members AS hm
    WHERE hm.household_id = missions.household_id
      AND hm.user_id = (SELECT auth.uid())
      AND hm.status = 'active'
  )
);

CREATE POLICY mission_submissions_select_active_member
ON public.mission_submissions
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.household_members AS hm
    WHERE hm.household_id = mission_submissions.household_id
      AND hm.user_id = (SELECT auth.uid())
      AND hm.status = 'active'
  )
);

CREATE POLICY points_ledger_select_active_member
ON public.points_ledger
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.household_members AS hm
    WHERE hm.household_id = points_ledger.household_id
      AND hm.user_id = (SELECT auth.uid())
      AND hm.status = 'active'
  )
);

CREATE POLICY household_unlocks_select_active_member
ON public.household_unlocks
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.household_members AS hm
    WHERE hm.household_id = household_unlocks.household_id
      AND hm.user_id = (SELECT auth.uid())
      AND hm.status = 'active'
  )
);

COMMIT;
