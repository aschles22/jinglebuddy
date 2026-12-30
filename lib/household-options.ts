export type HouseholdMembershipRow = { household_id?: unknown };

export type HouseholdOption = { householdId: string; label: string };

/**
 * Build stable display options from RLS-scoped active membership rows.
 * Database row order is unspecified, so sort opaque IDs before assigning labels.
 */
export function buildHouseholdOptions(
  rows: readonly HouseholdMembershipRow[],
): HouseholdOption[] {
  const householdIds = [...new Set(
    rows
      .map((row) => row?.household_id)
      .filter((id): id is string => typeof id === "string" && id.length > 0),
  )].sort((left, right) => (left < right ? -1 : left > right ? 1 : 0));

  return householdIds.map((householdId, index) => ({
    householdId,
    label: `Household ${index + 1}`,
  }));
}
