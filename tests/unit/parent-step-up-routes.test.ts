import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getConfiguredSiteUrl: vi.fn(() => new URL("https://jinglebuddy.test")),
  resolveParentPinContext: vi.fn(),
  validateParentStepUpForHousehold: vi.fn(),
  readAdultSessionKeyFromCookies: vi.fn(),
  approveDevicePairingRequest: vi.fn(),
  previewDevicePairingRequest: vi.fn(),
  approveKidDevicePairingRequest: vi.fn(),
  revokeHouseholdDevice: vi.fn(),
  createSupabaseServiceRoleClient: vi.fn(() => ({ rpc: vi.fn(), from: vi.fn() })),
  recordHouseholdSecurityEvent: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/auth-redirect", () => ({ getConfiguredSiteUrl: mocks.getConfiguredSiteUrl }));
vi.mock("@/lib/supabase/parent-pin-context", () => ({
  resolveParentPinContext: mocks.resolveParentPinContext,
  validateParentStepUpForHousehold: mocks.validateParentStepUpForHousehold,
}));
vi.mock("@/lib/supabase/session-lifecycle", () => ({
  readAdultSessionKeyFromCookies: mocks.readAdultSessionKeyFromCookies,
}));
vi.mock("@/lib/supabase/device-pairing-registry", () => ({
  approveDevicePairingRequest: mocks.approveDevicePairingRequest,
  previewDevicePairingRequest: mocks.previewDevicePairingRequest,
  approveKidDevicePairingRequest: mocks.approveKidDevicePairingRequest,
}));
vi.mock("@/lib/supabase/device-credentials", () => ({
  revokeHouseholdDevice: mocks.revokeHouseholdDevice,
}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServiceRoleClient: mocks.createSupabaseServiceRoleClient,
}));
vi.mock("@/lib/supabase/household-notifications", () => ({
  recordHouseholdSecurityEvent: mocks.recordHouseholdSecurityEvent,
}));

import { POST as approveParent } from "@/app/api/parent/devices/pairing-approve/route";
import { POST as approveKid } from "@/app/api/parent/devices/kid-pairing-approve/route";
import { POST as revokeDevice } from "@/app/api/parent/devices/revoke/route";
import { POST as reviewMission } from "@/app/api/parent/missions/review/route";
import { POST as createMission } from "@/app/api/parent/missions/route";

const householdId = "11111111-1111-4111-8111-111111111111";
const requestId = "22222222-2222-4222-8222-222222222222";
const context = {
  userId: "33333333-3333-4333-8333-333333333333",
  householdId,
  deviceId: "44444444-4444-4444-8444-444444444444",
  sessionKeyHash: "hash",
  service: {
    rpc: vi.fn().mockResolvedValue({ data: "approved", error: null }),
    from: vi.fn(),
  },
};

function post(path: string, body: unknown) {
  return new Request(`https://jinglebuddy.test${path}`, {
    method: "POST",
    headers: { origin: "https://jinglebuddy.test", "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("gated parent routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.readAdultSessionKeyFromCookies.mockResolvedValue("session-key-long-enough");
    mocks.resolveParentPinContext.mockResolvedValue(context);
    mocks.previewDevicePairingRequest.mockResolvedValue({
      requestId,
      intendedMode: "parent",
      displayName: "Office tablet",
      expiresAt: "2026-12-31T04:00:00Z",
      status: "pending",
    });
    mocks.approveDevicePairingRequest.mockResolvedValue(true);
    mocks.approveKidDevicePairingRequest.mockResolvedValue(true);
    mocks.revokeHouseholdDevice.mockResolvedValue(true);
    mocks.createSupabaseServiceRoleClient.mockReturnValue({
      rpc: vi.fn().mockResolvedValue({ data: "approved", error: null }),
      from: vi.fn(),
    });
    context.service.rpc.mockResolvedValue({ data: "approved", error: null });
  });

  it.each([
    ["parent approve", () => approveParent(post("/api/parent/devices/pairing-approve", { householdId, requestId, token: "token-value-long-enough" }))],
    ["kid approve", () => approveKid(post("/api/parent/devices/kid-pairing-approve", { householdId, requestId, token: "token-value-long-enough" }))],
    ["revoke", () => revokeDevice(post("/api/parent/devices/revoke", { householdId, deviceId: requestId }))],
    ["mission approve", () => reviewMission(post("/api/parent/missions/review", { householdId, submissionId: requestId, action: "approve" }))],
  ])("%s rejects without a fresh step-up", async (_label, run) => {
    mocks.validateParentStepUpForHousehold.mockResolvedValue(false);
    const response = await run();
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ code: "step_up_required" });
  });

  it("accepts gated parent approval after a fresh step-up", async () => {
    mocks.validateParentStepUpForHousehold.mockResolvedValue(true);
    const response = await approveParent(post("/api/parent/devices/pairing-approve", {
      householdId, requestId, token: "token-value-long-enough",
    }));
    expect(response.status).toBe(200);
  });

  it("does not require step-up to create a mission", async () => {
    mocks.validateParentStepUpForHousehold.mockResolvedValue(false);
    context.service.from.mockReturnValue({
      insert: () => ({
        select: () => ({ single: async () => ({ data: { id: requestId }, error: null }) }),
      }),
    });
    const response = await createMission(post("/api/parent/missions", {
      householdId, title: "Hang stockings", points: 5,
    }));
    expect(response.status).toBe(201);
    expect(mocks.validateParentStepUpForHousehold).not.toHaveBeenCalled();
  });
});
