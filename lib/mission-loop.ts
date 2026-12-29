// Mission loop rules from product/requirements/mission-loop-mvp.md (v0.2).
// Pure functions only. Role checks here model the rules; they are not production security.

export type Status = "Created" | "Assigned" | "Pending Approval" | "Redo Requested" | "Approved";

export type Mission = {
  id: string;
  title: string;
  note: string;
  points: number;
  status: Status;
  childId: string | null;
  attempts: number;
  updatedByParent: boolean;
};

export type Child = { id: string; nickname: string; avatar?: string };
export type Grant = { missionId: string; childId: string; points: number; date: string };
export type ZoneId = "reindeer" | "toys" | "sleigh";

export type State = {
  householdId: string;
  children: readonly Child[];
  missions: Mission[];
  ledger: Grant[];
  unlocked: ZoneId[];
};

export type Actor = { role: "parent" | "kid_mode"; householdId: string } | null;

export type Action =
  | { type: "create"; id: string; title: string; note?: string; points: number }
  | { type: "assign"; id: string; childId: string }
  | { type: "submit"; id: string; childId: string }
  | { type: "approve"; id: string }
  | { type: "redo"; id: string }
  | { type: "edit"; id: string; title: string; note: string; points: number }
  | { type: "delete"; id: string };

export type Result = { ok: true; state: State } | { ok: false; status: 400 | 401 | 403 | 409; error: string };

export const DEFAULT_POINTS = 15;

export const ZONES: { id: ZoneId; name: string; perChild: number; from: string }[] = [
  { id: "reindeer", name: "Reindeer Stables", perChild: 60, from: "11-01" },
  { id: "toys", name: "Toy Factory", perChild: 135, from: "12-01" },
  { id: "sleigh", name: "Sleigh Launchpad", perChild: 225, from: "12-01" },
];

export function initialState(householdId: string, children: readonly Child[]): State {
  return { householdId, children, missions: [], ledger: [], unlocked: [] };
}

export const threshold = (state: State, zone: ZoneId) =>
  ZONES.find((z) => z.id === zone)!.perChild * Math.max(1, state.children.length);

/** Points that count toward a zone. `date` is YYYY-MM-DD in household local time. */
export function countingPoints(state: State, zone: ZoneId, date: string): number {
  const { from } = ZONES.find((z) => z.id === zone)!;
  const year = date.slice(0, 4);
  return state.ledger
    .filter((g) => g.date >= `${year}-${from}` && g.date <= `${year}-12-23`)
    .reduce((sum, g) => sum + g.points, 0);
}

export const totalPoints = (state: State, childId?: string) =>
  state.ledger.filter((g) => !childId || g.childId === childId).reduce((sum, g) => sum + g.points, 0);

const fail = (status: 400 | 401 | 403 | 409, error: string): Result => ({ ok: false, status, error });
const validPoints = (p: number) => Number.isInteger(p) && p >= 1 && p <= 100;

export function apply(state: State, action: Action, actor: Actor, today: string): Result {
  if (!actor) return fail(401, "Please sign in.");
  if (actor.householdId !== state.householdId) return fail(403, "That belongs to another household.");
  if (action.type !== "submit" && actor.role !== "parent") return fail(403, "A grown-up needs to do that.");
  if (action.type === "submit" && actor.role !== "kid_mode") return fail(403, "Missions are sent from Kid Mode.");

  if (action.type === "create") {
    if (!action.title.trim()) return fail(400, "Give the mission a name.");
    if (!validPoints(action.points)) return fail(400, "Points must be a whole number from 1 to 100.");
    if (state.missions.some((m) => m.id === action.id)) return fail(409, "That mission already exists.");
    const mission: Mission = {
      id: action.id,
      title: action.title.trim(),
      note: action.note?.trim() ?? "",
      points: action.points,
      status: "Created",
      childId: null,
      attempts: 0,
      updatedByParent: false,
    };
    return { ok: true, state: { ...state, missions: [...state.missions, mission] } };
  }

  const mission = state.missions.find((m) => m.id === action.id);
  if (!mission) return fail(409, "That mission is no longer there.");
  const update = (changes: Partial<Mission>): State => ({
    ...state,
    missions: state.missions.map((m) => (m.id === mission.id ? { ...m, ...changes } : m)),
  });
  const wrongStep = fail(409, "That mission is not ready for this step.");

  switch (action.type) {
    case "assign":
      if (mission.status !== "Created") return wrongStep;
      if (!state.children.some((c) => c.id === action.childId)) return fail(400, "Pick a child.");
      return { ok: true, state: update({ status: "Assigned", childId: action.childId }) };
    case "submit":
      if (mission.childId !== action.childId) return fail(403, "That mission belongs to someone else.");
      if (mission.status !== "Assigned" && mission.status !== "Redo Requested") return wrongStep;
      return { ok: true, state: update({ status: "Pending Approval", attempts: mission.attempts + 1 }) };
    case "redo":
      if (mission.status !== "Pending Approval") return wrongStep;
      return { ok: true, state: update({ status: "Redo Requested" }) };
    case "edit":
      if (mission.status === "Approved") return wrongStep;
      if (!action.title.trim()) return fail(400, "Give the mission a name.");
      if (!validPoints(action.points)) return fail(400, "Points must be a whole number from 1 to 100.");
      return {
        ok: true,
        state: update({
          title: action.title.trim(),
          note: action.note.trim(),
          points: action.points,
          updatedByParent: mission.status === "Pending Approval",
        }),
      };
    case "delete":
      if (mission.status === "Approved") return wrongStep;
      return { ok: true, state: { ...state, missions: state.missions.filter((m) => m !== mission) } };
    case "approve": {
      if (mission.status !== "Pending Approval") return wrongStep;
      const next = update({ status: "Approved" });
      next.ledger = [...state.ledger, { missionId: mission.id, childId: mission.childId!, points: mission.points, date: today }];
      const newly = ZONES.filter(
        (z) => !next.unlocked.includes(z.id) && countingPoints(next, z.id, today) >= threshold(next, z.id),
      ).map((z) => z.id);
      next.unlocked = [...next.unlocked, ...newly];
      return { ok: true, state: next };
    }
  }
}
