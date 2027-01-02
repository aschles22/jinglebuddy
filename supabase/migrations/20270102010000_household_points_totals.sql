-- Household-scoped per-child points totals for parent and Kid Mode reads.
-- Local/synthetic only. service_role executes the public wrapper after the
-- existing parent-device or Kid Mode credential checks.

CREATE OR REPLACE FUNCTION private.household_points_totals(
  p_household_id uuid
)
RETURNS TABLE (
  child_id uuid,
  points integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
BEGIN
  IF p_household_id IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT l.child_id, COALESCE(SUM(l.points_awarded), 0)::integer
  FROM public.points_ledger AS l
  WHERE l.household_id = p_household_id
  GROUP BY l.child_id;
END;
$$;

REVOKE ALL ON FUNCTION private.household_points_totals(uuid)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.household_points_totals(
  p_household_id uuid
)
RETURNS TABLE (
  child_id uuid,
  points integer
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog, private
AS $$
  SELECT * FROM private.household_points_totals(p_household_id);
$$;

REVOKE ALL ON FUNCTION public.household_points_totals(uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.household_points_totals(uuid)
  TO service_role;
