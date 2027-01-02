import { describe, expect, it } from "vitest";
import { householdPointsFromTotals } from "@/lib/household-points";

describe("householdPointsFromTotals", () => {
  it("sums per-child totals without reading ledger rows", () => {
    expect(householdPointsFromTotals([
      { child_id: "child-a", points: 10 },
      { child_id: "child-b", points: 5 },
    ])).toEqual({
      householdPoints: 15,
      pointsByChild: new Map([["child-a", 10], ["child-b", 5]]),
    });
  });
});
