import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getConfiguredSiteUrl: vi.fn(() => new URL("https://jinglebuddy.test")),
  resolveParentPinContext: vi.fn(),
  readAdultSessionKeyFromCookies: vi.fn(),
  previewDevicePairingRequest: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServiceRoleClient: vi.fn(() => ({ rpc: vi.fn(), from: vi.fn() })),
}));
vi.mock("@/lib/supabase/auth-redirect", () => ({ getConfiguredSiteUrl: mocks.getConfiguredSiteUrl }));
vi.mock("@/lib/supabase/parent-pin-context", () => ({
  resolveParentPinContext: mocks.resolveParentPinContext,
}));
vi.mock("@/lib/supabase/session-lifecycle", () => ({
  readAdultSessionKeyFromCookies: mocks.readAdultSessionKeyFromCookies,
}));
vi.mock("@/lib/supabase/device-pairing-registry", () => ({
  previewDevicePairingRequest: mocks.previewDevicePairingRequest,
  approveDevicePairingRequest: vi.fn(),
  approveKidDevicePairingRequest: vi.fn(),
}));
vi.mock("@/lib/supabase/device-credentials", () => ({
  revokeHouseholdDevice: vi.fn(),
}));
vi.mock("@/lib/supabase/household-notifications", () => ({
  recordHouseholdSecurityEvent: vi.fn(),
}));
vi.mock("@/lib/supabase/parent-step-up-policy", async () => {
  const actual = await vi.importActual<typeof import("@/lib/supabase/parent-step-up-policy")>(
    "@/lib/supabase/parent-step-up-policy",
  );
  return {
    ...actual,
    enforceParentStepUpIfRequired: vi.fn(async () => false),
  };
});

import { POST as createMission } from "@/app/api/parent/missions/route";
import { POST as assignMission } from "@/app/api/parent/missions/assign/route";
import { POST as editMission } from "@/app/api/parent/missions/edit/route";
import { POST as reviewMission } from "@/app/api/parent/missions/review/route";
import { POST as approveParent } from "@/app/api/parent/devices/pairing-approve/route";
import { POST as approveKid } from "@/app/api/parent/devices/kid-pairing-approve/route";
import { POST as revokeDevice } from "@/app/api/parent/devices/revoke/route";
import { POST as approveRecovery } from "@/app/api/parent/pin/recovery/approve/route";

const householdId = "11111111-1111-4111-8111-111111111111";
const requestId = "22222222-2222-4222-8222-222222222222";
const context = {
  userId: "33333333-3333-4333-8333-333333333333",
  householdId,
  deviceId: "44444444-4444-4444-8444-444444444444",
  sessionKeyHash: "hash",
  service: { rpc: vi.fn(), from: vi.fn() },
};

function post(path: string, body: unknown) {
  return new Request(`https://jinglebuddy.test${path}`, {
    method: "POST",
    headers: { origin: "https://jinglebuddy.test", "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("parent step-up required responses", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getConfiguredSiteUrl.mockReturnValue(new URL("https://jinglebuddy.test"));
    mocks.readAdultSessionKeyFromCookies.mockResolvedValue("session-key-long-enough");
    mocks.resolveParentPinContext.mockResolvedValue(context);
  });

  it.each([
    ["create mission", () => createMission(post("/api/parent/missions", { householdId, title: "Hang stockings", points: 5 }))],
    ["assign mission", () => assignMission(post("/api/parent/missions/assign", { householdId, missionId: requestId, childId: requestId }))],
    ["edit mission", () => editMission(post("/api/parent/missions/edit", { householdId, missionId: requestId, title: "Hang stockings", points: 5 }))],
    ["review mission", () => reviewMission(post("/api/parent/missions/review", { householdId, submissionId: requestId, action: "approve" }))],
    ["approve parent device", () => approveParent(post("/api/parent/devices/pairing-approve", { householdId, requestId, token: "token-value-long-enough" }))],
    ["approve kid device", () => approveKid(post("/api/parent/devices/kid-pairing-approve", { householdId, requestId, token: "token-value-long-enough" }))],
    ["revoke device", () => revokeDevice(post("/api/parent/devices/revoke", { householdId, deviceId: requestId }))],
    ["approve pin recovery", () => approveRecovery(post("/api/parent/pin/recovery/approve", { householdId, requestId }))],
  ])("%s returns 403 with code step_up_required", async (_label, run) => {
    const response = await run();
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ code: "step_up_required" });
  });
});
