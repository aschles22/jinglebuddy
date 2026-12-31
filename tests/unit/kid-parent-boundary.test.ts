import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getConfiguredSiteUrl: vi.fn(() => new URL("https://jinglebuddy.test")),
  resolveParentPinContext: vi.fn(),
  createSupabaseServiceRoleClient: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/auth-redirect", () => ({
  getConfiguredSiteUrl: mocks.getConfiguredSiteUrl,
}));
vi.mock("@/lib/supabase/parent-pin-context", () => ({
  resolveParentPinContext: mocks.resolveParentPinContext,
  validateParentStepUpForHousehold: vi.fn(async () => true),
}));
vi.mock("@/lib/supabase/parent-step-up-policy", () => ({
  enforceParentStepUpIfRequired: vi.fn(async () => true),
  parentStepUpRequiredResponse: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServiceRoleClient: mocks.createSupabaseServiceRoleClient,
}));
vi.mock("@/lib/supabase/session-lifecycle", () => ({
  readAdultSessionKeyFromCookies: vi.fn(async () => null),
}));

import { GET as listMissions, POST as createMission } from "@/app/api/parent/missions/route";
import { POST as reviewMission } from "@/app/api/parent/missions/review/route";
import { GET as listDevices } from "@/app/api/parent/devices/route";
import { POST as revokeDevice } from "@/app/api/parent/devices/revoke/route";

const householdId = "11111111-1111-4111-8111-111111111111";

describe("Kid Mode cannot invoke parent-only operations", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getConfiguredSiteUrl.mockReturnValue(new URL("https://jinglebuddy.test"));
    mocks.resolveParentPinContext.mockResolvedValue(null);
    mocks.createSupabaseServiceRoleClient.mockReturnValue({ from: vi.fn(), rpc: vi.fn() });
  });

  it.each([
    ["list missions", () => listMissions(new Request(`https://jinglebuddy.test/api/parent/missions?householdId=${householdId}`))],
    ["create mission", () => createMission(new Request("https://jinglebuddy.test/api/parent/missions", {
      method: "POST",
      headers: { origin: "https://jinglebuddy.test", "content-type": "application/json" },
      body: JSON.stringify({ householdId, title: "Nope", points: 5 }),
    }))],
    ["review mission", () => reviewMission(new Request("https://jinglebuddy.test/api/parent/missions/review", {
      method: "POST",
      headers: { origin: "https://jinglebuddy.test", "content-type": "application/json" },
      body: JSON.stringify({ householdId, submissionId: householdId, action: "approve" }),
    }))],
    ["list devices", () => listDevices(new Request(`https://jinglebuddy.test/api/parent/devices?householdId=${householdId}`))],
    ["revoke device", () => revokeDevice(new Request("https://jinglebuddy.test/api/parent/devices/revoke", {
      method: "POST",
      headers: { origin: "https://jinglebuddy.test", "content-type": "application/json" },
      body: JSON.stringify({ householdId, deviceId: householdId }),
    }))],
  ])("%s fails closed without parent authorization context", async (_label, run) => {
    const response = await run();
    expect(response).toBeDefined();
    expect(response!.status).toBeGreaterThanOrEqual(401);
    expect(response!.status).toBeLessThan(500);
    expect(mocks.createSupabaseServiceRoleClient).not.toHaveBeenCalled();
  });
});
