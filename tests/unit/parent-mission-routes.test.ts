import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getConfiguredSiteUrl: vi.fn(() => new URL("https://jinglebuddy.test")),
  resolveParentPinContext: vi.fn(),
}));

vi.mock("@/lib/supabase/auth-redirect", () => ({
  getConfiguredSiteUrl: mocks.getConfiguredSiteUrl,
}));
vi.mock("@/lib/supabase/parent-pin-context", () => ({
  resolveParentPinContext: mocks.resolveParentPinContext,
}));
vi.mock("@/lib/supabase/parent-step-up-policy", () => ({
  enforceParentStepUpIfRequired: vi.fn(async () => true),
  parentStepUpRequiredResponse: vi.fn(),
}));

import { GET as listMissions, POST as createMission } from "@/app/api/parent/missions/route";
import { POST as assignMission } from "@/app/api/parent/missions/assign/route";
import { POST as reviewMission } from "@/app/api/parent/missions/review/route";

const householdId = "11111111-1111-4111-8111-111111111111";
const otherHouseholdId = "99999999-9999-4999-8999-999999999999";
const childId = "22222222-2222-4222-8222-222222222222";
const foreignChildId = "33333333-3333-4333-8333-333333333333";
const missionId = "44444444-4444-4444-8444-444444444444";
const from = vi.fn();
const rpc = vi.fn();
const context = {
  userId: "55555555-5555-4555-8555-555555555555",
  householdId,
  deviceId: "66666666-6666-4666-8666-666666666666",
  sessionKeyHash: "hash",
  service: { from, rpc },
};

function jsonRequest(url: string, body: unknown, origin?: string) {
  return new Request(url, {
    method: "POST",
    headers: {
      ...(origin ? { origin } : {}),
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

describe("parent mission routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getConfiguredSiteUrl.mockReturnValue(new URL("https://jinglebuddy.test"));
    mocks.resolveParentPinContext.mockResolvedValue(context);
  });

  it.each([
    ["create", () => createMission(jsonRequest("https://jinglebuddy.test/api/parent/missions", { householdId, title: "Hang stockings", points: 5 }))],
    ["assign", () => assignMission(jsonRequest("https://jinglebuddy.test/api/parent/missions/assign", { householdId, missionId, childId }))],
    ["review", () => reviewMission(jsonRequest("https://jinglebuddy.test/api/parent/missions/review", { householdId, submissionId: missionId, action: "approve" }))],
  ])("%s rejects a missing Origin before authorization", async (_label, run) => {
    const response = await run();
    expect(response.status).toBe(403);
    expect(mocks.resolveParentPinContext).not.toHaveBeenCalled();
    expect(from).not.toHaveBeenCalled();
  });

  it("rejects a wrong Origin on mission create", async () => {
    const response = await createMission(jsonRequest(
      "https://jinglebuddy.test/api/parent/missions",
      { householdId, title: "Hang stockings", points: 5 },
      "https://attacker.test",
    ));
    expect(response.status).toBe(403);
    expect(mocks.resolveParentPinContext).not.toHaveBeenCalled();
  });

  it.each(["https://jinglebuddy.test", "http://localhost:3000", "http://127.0.0.1:3000"])(
    "accepts supported Origin %s for mission create",
    async (origin) => {
      const insert = vi.fn(() => ({
        select: () => ({ single: async () => ({ data: { id: missionId }, error: null }) }),
      }));
      from.mockReturnValue({ insert });
      const response = await createMission(jsonRequest(
        "https://jinglebuddy.test/api/parent/missions",
        { householdId, title: "Hang stockings", points: 5 },
        origin,
      ));
      expect(response.status).toBe(201);
    },
  );

  it("rejects a parent whose adult session, membership, or device trust cannot be verified", async () => {
    mocks.resolveParentPinContext.mockResolvedValue(null);
    const response = await createMission(jsonRequest(
      "https://jinglebuddy.test/api/parent/missions",
      { householdId, title: "Hang stockings", points: 5 },
      "https://jinglebuddy.test",
    ));
    expect(response.status).toBe(403);
    expect(from).not.toHaveBeenCalled();
  });

  it("rejects a forged household identifier from the client", async () => {
    mocks.resolveParentPinContext.mockResolvedValue(null);
    const response = await createMission(jsonRequest(
      "https://jinglebuddy.test/api/parent/missions",
      { householdId: otherHouseholdId, title: "Hang stockings", points: 5 },
      "https://jinglebuddy.test",
    ));
    expect(response.status).toBe(403);
    expect(mocks.resolveParentPinContext).toHaveBeenCalledWith(otherHouseholdId);
    expect(from).not.toHaveBeenCalled();
  });

  it("lists missions only for the verified household", async () => {
    const missionsQuery = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockResolvedValue({ data: [], error: null }),
    };
    const childrenQuery = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockResolvedValue({ data: [], error: null }),
    };
    const submissionsQuery = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockResolvedValue({ data: [], error: null }),
    };
    const ledgerQuery = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({
        data: [{ submission_id: missionId, child_id: childId, points_awarded: 15 }],
        error: null,
      }),
    };
    from.mockImplementation((table: string) => {
      if (table === "missions") return missionsQuery;
      if (table === "mission_submissions") return submissionsQuery;
      if (table === "points_ledger") return ledgerQuery;
      return childrenQuery;
    });
    rpc.mockResolvedValue({ data: [{ child_id: childId, points: 15 }], error: null });

    const response = await listMissions(new Request(
      `https://jinglebuddy.test/api/parent/missions?householdId=${householdId}`,
    ));
    expect(response?.status).toBe(200);
    expect(await response?.json()).toMatchObject({ householdPoints: 15 });
    expect(missionsQuery.eq).toHaveBeenCalledWith("household_id", householdId);
    expect(childrenQuery.eq).toHaveBeenCalledWith("household_id", householdId);
    expect(ledgerQuery.eq).toHaveBeenCalledWith("household_id", householdId);
    expect(rpc).toHaveBeenCalledWith("household_points_totals", { p_household_id: householdId });
  });

  it("rejects assigning a forged child identifier from another household", async () => {
    const childQuery = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
    };
    from.mockReturnValue(childQuery);

    const response = await assignMission(jsonRequest(
      "https://jinglebuddy.test/api/parent/missions/assign",
      { householdId, missionId, childId: foreignChildId },
      "https://jinglebuddy.test",
    ));
    expect(response.status).toBe(404);
    expect(childQuery.eq).toHaveBeenCalledWith("household_id", householdId);
  });

  it("returns 503 when assigning a child hits a database error", async () => {
    const childQuery = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: null, error: { code: "57014" } }),
    };
    from.mockReturnValue(childQuery);

    const response = await assignMission(jsonRequest(
      "https://jinglebuddy.test/api/parent/missions/assign",
      { householdId, missionId, childId },
      "https://jinglebuddy.test",
    ));
    expect(response.status).toBe(503);
  });
});
