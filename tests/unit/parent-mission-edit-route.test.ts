import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getConfiguredSiteUrl: vi.fn(() => new URL("https://jinglebuddy.test")),
  resolveParentPinContext: vi.fn(),
  enforceParentStepUpIfRequired: vi.fn(async () => true),
}));

vi.mock("@/lib/supabase/auth-redirect", () => ({
  getConfiguredSiteUrl: mocks.getConfiguredSiteUrl,
}));
vi.mock("@/lib/supabase/parent-pin-context", () => ({
  resolveParentPinContext: mocks.resolveParentPinContext,
}));
vi.mock("@/lib/supabase/parent-step-up-policy", () => ({
  enforceParentStepUpIfRequired: mocks.enforceParentStepUpIfRequired,
  parentStepUpRequiredResponse: vi.fn(),
}));

import { POST } from "@/app/api/parent/missions/edit/route";

const householdId = "11111111-1111-4111-8111-111111111111";
const otherHouseholdId = "99999999-9999-4999-8999-999999999999";
const missionId = "44444444-4444-4444-8444-444444444444";
const eq = vi.fn();
const update = vi.fn();
const from = vi.fn();
const context = {
  userId: "55555555-5555-4555-8555-555555555555",
  householdId,
  deviceId: "66666666-6666-4666-8666-666666666666",
  sessionKeyHash: "hash",
  service: { from },
};

function editRequest(body: unknown, origin = "https://jinglebuddy.test") {
  return new Request("https://jinglebuddy.test/api/parent/missions/edit", {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/parent/missions/edit", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getConfiguredSiteUrl.mockReturnValue(new URL("https://jinglebuddy.test"));
    mocks.resolveParentPinContext.mockResolvedValue(context);
    mocks.enforceParentStepUpIfRequired.mockResolvedValue(true);
    eq.mockReturnValue({
      eq,
      select: () => ({
        maybeSingle: async () => ({ data: { id: missionId }, error: null }),
      }),
    });
    update.mockReturnValue({ eq });
    from.mockReturnValue({ update });
  });

  it("updates a mission in the verified household", async () => {
    const response = await POST(editRequest({
      householdId,
      missionId,
      title: "Hang stockings",
      note: "After dinner",
      points: 10,
    }));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(from).toHaveBeenCalledWith("missions");
    expect(update).toHaveBeenCalledWith(expect.objectContaining({
      title: "Hang stockings",
      note: "After dinner",
      points: 10,
    }));
    expect(eq).toHaveBeenCalledWith("id", missionId);
    expect(eq).toHaveBeenCalledWith("household_id", householdId);
  });

  it("rejects invalid title or points before authorization", async () => {
    const response = await POST(editRequest({
      householdId,
      missionId,
      title: "",
      points: 0,
    }));
    expect(response.status).toBe(400);
    expect(mocks.resolveParentPinContext).not.toHaveBeenCalled();
    expect(from).not.toHaveBeenCalled();
  });

  it("denies a parent who cannot prove membership in the requested household", async () => {
    mocks.resolveParentPinContext.mockResolvedValue(null);
    const response = await POST(editRequest({
      householdId: otherHouseholdId,
      missionId,
      title: "Hang stockings",
      points: 10,
    }));
    expect(response.status).toBe(403);
    expect(mocks.resolveParentPinContext).toHaveBeenCalledWith(otherHouseholdId);
    expect(from).not.toHaveBeenCalled();
  });

  it("returns not found when the mission is outside the verified household", async () => {
    eq.mockReturnValue({
      eq,
      select: () => ({
        maybeSingle: async () => ({ data: null, error: null }),
      }),
    });
    const response = await POST(editRequest({
      householdId,
      missionId,
      title: "Hang stockings",
      points: 10,
    }));
    expect(response.status).toBe(404);
    expect(eq).toHaveBeenCalledWith("household_id", householdId);
  });

  it("returns 503 when the mission update hits a database error", async () => {
    eq.mockReturnValue({
      eq,
      select: () => ({
        maybeSingle: async () => ({ data: null, error: { code: "57014" } }),
      }),
    });
    const response = await POST(editRequest({
      householdId,
      missionId,
      title: "Hang stockings",
      points: 10,
    }));
    expect(response.status).toBe(503);
  });

  it("rejects a missing Origin before reading the body", async () => {
    const response = await POST(new Request("https://jinglebuddy.test/api/parent/missions/edit", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ householdId, missionId, title: "Hang stockings", points: 10 }),
    }));
    expect(response.status).toBe(403);
    expect(mocks.resolveParentPinContext).not.toHaveBeenCalled();
  });
});
