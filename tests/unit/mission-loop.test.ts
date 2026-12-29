import { describe, expect, it } from "vitest";
import { apply, initialState, totalPoints, type Action, type Actor, type State } from "../../lib/mission-loop";

const children = [
  { id: "a", nickname: "Sparkle Elf" },
  { id: "b", nickname: "Dasher 1" },
];
const parent: Actor = { role: "parent", householdId: "h" };
const kid: Actor = { role: "kid_mode", householdId: "h" };
const start = () => initialState("h", children);

function must(state: State, action: Action, actor: Actor = parent, date = "2027-12-05"): State {
  const result = apply(state, action, actor, date);
  if (!result.ok) throw new Error(result.error);
  return result.state;
}

function pending(state: State = start(), id = "m", points = 15, date?: string) {
  state = must(state, { type: "create", id, title: "Tidy", points }, parent, date);
  state = must(state, { type: "assign", id, childId: "a" }, parent, date);
  return must(state, { type: "submit", id, childId: "a" }, kid, date);
}

const approve = (state: State, id = "m", date?: string) => must(state, { type: "approve", id }, parent, date);
const status = (state: State, action: Action, actor: Actor) => {
  const result = apply(state, action, actor, "2027-12-05");
  return result.ok ? 200 : result.status;
};

describe("mission loop", () => {
  it("awards points once, only on approval", () => {
    const waiting = pending();
    expect(totalPoints(waiting)).toBe(0);
    const done = approve(waiting);
    expect(totalPoints(done, "a")).toBe(15);
    expect(status(done, { type: "approve", id: "m" }, parent)).toBe(409);
  });

  it("keeps each child's copy of a mission separate", () => {
    let state = start();
    for (const [id, childId] of [["m-a", "a"], ["m-b", "b"]]) {
      state = must(state, { type: "create", id, title: "Tidy", points: 15 });
      state = must(state, { type: "assign", id, childId });
    }
    expect(status(state, { type: "submit", id: "m-a", childId: "b" }, kid)).toBe(403);
    state = must(state, { type: "submit", id: "m-a", childId: "a" }, kid);
    expect(state.missions.map((m) => m.status)).toEqual(["Pending Approval", "Assigned"]);
    state = approve(state, "m-a");
    expect([totalPoints(state, "a"), totalPoints(state, "b")]).toEqual([15, 0]);
  });

  it("lets a redo be resubmitted", () => {
    let state = must(pending(), { type: "redo", id: "m" });
    expect(state.missions[0].status).toBe("Redo Requested");
    state = must(state, { type: "submit", id: "m", childId: "a" }, kid);
    expect(state.missions[0]).toMatchObject({ status: "Pending Approval", attempts: 2 });
  });

  it("blocks unauthorized actors", () => {
    const state = pending();
    expect(status(state, { type: "approve", id: "m" }, kid)).toBe(403);
    expect(status(state, { type: "approve", id: "m" }, null)).toBe(401);
    expect(status(state, { type: "approve", id: "m" }, { role: "parent", householdId: "other" })).toBe(403);
  });

  it("rejects skipped steps and bad points", () => {
    const state = must(start(), { type: "create", id: "m", title: "Tidy", points: 15 });
    expect(status(state, { type: "approve", id: "m" }, parent)).toBe(409);
    for (const points of [0, -1, 1.5, NaN, 101]) {
      expect(status(state, { type: "create", id: "x", title: "Bad", points }, parent)).toBe(400);
    }
  });

  it("deletes pending missions but keeps approved ones final", () => {
    expect(must(pending(), { type: "delete", id: "m" }).missions).toHaveLength(0);
    const done = approve(pending());
    expect(status(done, { type: "delete", id: "m" }, parent)).toBe(409);
    expect(status(done, { type: "edit", id: "m", title: "x", note: "", points: 1 }, parent)).toBe(409);
  });

  it("unlocks Reindeer Stables at 60 points per child", () => {
    let state = approve(pending(start(), "1", 100), "1");
    expect(state.unlocked).toEqual([]);
    state = approve(pending(state, "2", 20), "2");
    expect(state.unlocked).toEqual(["reindeer"]);
  });

  it("does not let November finish the map", () => {
    let state = start();
    for (let i = 0; i < 9; i++) {
      state = approve(pending(state, `n${i}`, 100, "2027-11-10"), `n${i}`, "2027-11-10");
    }
    expect(state.unlocked).toEqual(["reindeer"]);
    state = approve(pending(state, "dec", 15), "dec");
    expect(state.unlocked).toEqual(["reindeer"]);
  });

  it("unlocks nothing after December 23", () => {
    let state = approve(pending(start(), "1", 100, "2027-12-24"), "1", "2027-12-24");
    state = approve(pending(state, "2", 100, "2027-12-24"), "2", "2027-12-24");
    expect(state.unlocked).toEqual([]);
    expect(totalPoints(state)).toBe(200);
  });
});
