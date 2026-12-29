import { describe, expect, it } from "vitest";
import { apply, countingPoints, initialState, threshold, totalPoints, type Action, type Actor, type State } from "../../lib/mission-loop";

const parent: Actor = { role: "parent", householdId: "h" };
const kid: Actor = { role: "kid_mode", householdId: "h" };
const date = "2027-12-05";

function must(state: State, action: Action, actor: Actor = parent): State {
  const result = apply(state, action, actor, date);
  if (!result.ok) throw new Error(result.error);
  return result.state;
}

function submitted(state: State, id: string, childId: string, points: number) {
  state = must(state, { type: "create", id, title: "Tidy", points });
  state = must(state, { type: "assign", id, childId });
  return must(state, { type: "submit", id, childId }, kid);
}

const start = () => initialState("h", [{ id: "a", nickname: "Sparkle Elf" }, { id: "b", nickname: "Dasher 1" }]);
const both = () => submitted(submitted(start(), "a1", "a", 70), "b1", "b", 50);

describe("parent approval (plan step 5)", () => {
  it("approves only the chosen child's completion", () => {
    const state = must(both(), { type: "approve", id: "b1" });
    expect(state.missions.map((m) => m.status)).toEqual(["Pending Approval", "Approved"]);
    expect([totalPoints(state, "a"), totalPoints(state, "b")]).toEqual([0, 50]);
  });

  it("rejects only the chosen child's completion and awards nothing", () => {
    const state = must(both(), { type: "redo", id: "a1" });
    expect(state.missions.map((m) => m.status)).toEqual(["Redo Requested", "Pending Approval"]);
    expect(state.ledger).toEqual([]);
  });

  it("refuses a second approval, redo or resubmission, leaving one grant", () => {
    const state = must(both(), { type: "approve", id: "a1" });
    for (const [action, actor] of [
      [{ type: "approve", id: "a1" }, parent],
      [{ type: "redo", id: "a1" }, parent],
      [{ type: "submit", id: "a1", childId: "a" }, kid],
    ] as const) {
      expect(apply(state, action, actor, date)).toMatchObject({ ok: false, status: 409 });
    }
    expect(state.ledger).toHaveLength(1);
  });
});

describe("progression (plan step 6)", () => {
  it("keeps each child's points separate and unlocks from the household total", () => {
    let state = must(both(), { type: "approve", id: "a1" });
    expect(state.unlocked).toEqual([]);
    state = must(state, { type: "approve", id: "b1" });
    expect([totalPoints(state, "a"), totalPoints(state, "b"), totalPoints(state)]).toEqual([70, 50, 120]);
    expect(countingPoints(state, "reindeer", date)).toBe(threshold(state, "reindeer"));
    expect(state.unlocked).toEqual(["reindeer"]);
  });
});
