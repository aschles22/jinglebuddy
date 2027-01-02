import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  getConfiguredSiteUrl: vi.fn(() => new URL("https://jinglebuddy.test")),
  resolveParentPinContext: vi.fn(),
  readAdultSessionKeyFromCookies: vi.fn(),
  previewDevicePairingRequest: vi.fn(),
  approveKidDevicePairingRequest: vi.fn(),
  createSupabaseServiceRoleClient: vi.fn(() => ({})),
}));

vi.mock("@/lib/supabase/auth-redirect", () => ({ getConfiguredSiteUrl: mocks.getConfiguredSiteUrl }));
vi.mock("@/lib/supabase/parent-pin-context", () => ({ resolveParentPinContext: mocks.resolveParentPinContext }));
vi.mock("@/lib/supabase/session-lifecycle", () => ({ readAdultSessionKeyFromCookies: mocks.readAdultSessionKeyFromCookies }));
vi.mock("@/lib/supabase/device-pairing-registry", () => ({
  previewDevicePairingRequest: mocks.previewDevicePairingRequest,
  approveKidDevicePairingRequest: mocks.approveKidDevicePairingRequest,
}));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServiceRoleClient: mocks.createSupabaseServiceRoleClient }));
vi.mock("@/lib/supabase/parent-step-up-policy", () => ({
  enforceParentStepUpIfRequired: vi.fn(async () => true),
  parentStepUpRequiredResponse: vi.fn(),
}));
vi.mock("@/lib/supabase/household-notifications", () => ({
  recordHouseholdSecurityEvent: vi.fn(),
}));

import { POST as preview } from "@/app/api/parent/devices/kid-pairing-preview/route";
import { POST as approve } from "@/app/api/parent/devices/kid-pairing-approve/route";

const householdId = "11111111-1111-4111-8111-111111111111";
const requestId = "22222222-2222-4222-8222-222222222222";

function post(path: string, body: unknown, origin = "https://jinglebuddy.test") {
  return new Request(`https://jinglebuddy.test${path}`, {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("child-device pairing approval routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.readAdultSessionKeyFromCookies.mockResolvedValue("session-key-long-enough");
    mocks.resolveParentPinContext.mockResolvedValue({
      userId: "33333333-3333-4333-8333-333333333333",
      householdId,
      service: {},
    });
  });

  it("rejects a parent-mode request on the child approval preview path", async () => {
    mocks.previewDevicePairingRequest.mockResolvedValue({
      requestId,
      intendedMode: "parent",
      displayName: "Parent phone",
      expiresAt: "2026-12-31T04:00:00Z",
      status: "pending",
    });
    const response = await preview(post("/api/parent/devices/kid-pairing-preview", {
      householdId, requestId, token: "token-value-long-enough",
    }));
    expect(response.status).toBe(409);
  });

  it("approves only through the kid-mode RPC", async () => {
    mocks.approveKidDevicePairingRequest.mockResolvedValue(true);
    const response = await approve(post("/api/parent/devices/kid-pairing-approve", {
      householdId, requestId, token: "token-value-long-enough",
    }));
    expect(response.status).toBe(200);
    expect(mocks.approveKidDevicePairingRequest).toHaveBeenCalled();
  });

  it("fails closed without a trusted parent context", async () => {
    mocks.resolveParentPinContext.mockResolvedValue(null);
    const response = await approve(post("/api/parent/devices/kid-pairing-approve", {
      householdId, requestId, token: "token-value-long-enough",
    }));
    expect(response.status).toBe(403);
    expect(mocks.approveKidDevicePairingRequest).not.toHaveBeenCalled();
  });
});
