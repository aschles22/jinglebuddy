export const PARENT_AWARDS_HISTORY_LIMIT = 200;

export type HouseholdPointsTotal = {
  child_id: string;
  points: number;
};

export function householdPointsFromTotals(rows: HouseholdPointsTotal[] | null | undefined) {
  const totals = Array.isArray(rows) ? rows : [];
  const pointsByChild = new Map<string, number>();
  let householdPoints = 0;
  for (const row of totals) {
    const points = typeof row.points === "number" ? row.points : 0;
    householdPoints += points;
    if (typeof row.child_id === "string") {
      pointsByChild.set(row.child_id, points);
    }
  }
  return { householdPoints, pointsByChild };
}
