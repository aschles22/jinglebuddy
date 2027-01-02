import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getConfiguredSiteUrl: vi.fn(() => new URL("https://jinglebuddy.test")),
  resolveParentPinContext: vi.fn(),
  readAdultSessionKeyFromCookies: vi.fn(),
  previewDevicePairingRequest: vi.fn(),
}));

vi.mock("@/lib/supabase/auth-redirect", () => ({ getConfiguredSiteUrl: mocks.getConfiguredSiteUrl }));
vi.mock("@/lib/supabase/parent-pin-context", () => ({ resolveParentPinContext: mocks.resolveParentPinContext }));
vi.mock("@/lib/supabase/session-lifecycle", () => ({ readAdultSessionKeyFromCookies: mocks.readAdultSessionKeyFromCookies }));
vi.mock("@/lib/supabase/device-pairing-registry", () => ({
  previewDevicePairingRequest: mocks.previewDevicePairingRequest,
}));

import { POST as previewParent } from "@/app/api/parent/devices/pairing-preview/route";
import { POST as previewKid } from "@/app/api/parent/devices/kid-pairing-preview/route";

const householdId = "11111111-1111-4111-8111-111111111111";
const requestId = "22222222-2222-4222-8222-222222222222";
const service = { rpc: vi.fn() };

function post(path: string, body: unknown) {
  return new Request(`https://jinglebuddy.test${path}`, {
    method: "POST",
    headers: { origin: "https://jinglebuddy.test", "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("pairing preview routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getConfiguredSiteUrl.mockReturnValue(new URL("https://jinglebuddy.test"));
    mocks.readAdultSessionKeyFromCookies.mockResolvedValue("session-key-long-enough");
    mocks.resolveParentPinContext.mockResolvedValue({
      userId: "33333333-3333-4333-8333-333333333333",
      householdId,
      service,
    });
  });

  it("returns a parent-mode preview on the parent path", async () => {
    mocks.previewDevicePairingRequest.mockResolvedValue({
      requestId,
      intendedMode: "parent",
      displayName: "Parent phone",
      expiresAt: "2026-12-31T04:00:00Z",
      status: "pending",
    });
    const response = await previewParent(post("/api/parent/devices/pairing-preview", {
      householdId, requestId, token: "token-value-long-enough",
    }));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ intendedMode: "parent", householdId });
    expect(mocks.previewDevicePairingRequest).toHaveBeenCalledWith(
      service,
      "33333333-3333-4333-8333-333333333333",
      "session-key-long-enough",
      householdId,
      requestId,
      "token-value-long-enough",
    );
  });

  it("rejects a kid-mode request on the parent preview path", async () => {
    mocks.previewDevicePairingRequest.mockResolvedValue({
      requestId,
      intendedMode: "kid",
      displayName: "Kid tablet",
      expiresAt: "2026-12-31T04:00:00Z",
      status: "pending",
    });
    const response = await previewParent(post("/api/parent/devices/pairing-preview", {
      householdId, requestId, token: "token-value-long-enough",
    }));
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ error: "This approval path is only for parent devices." });
  });

  it("rejects a parent-mode request on the child preview path", async () => {
    mocks.previewDevicePairingRequest.mockResolvedValue({
      requestId,
      intendedMode: "parent",
      displayName: "Parent phone",
      expiresAt: "2026-12-31T04:00:00Z",
      status: "pending",
    });
    const response = await previewKid(post("/api/parent/devices/kid-pairing-preview", {
      householdId, requestId, token: "token-value-long-enough",
    }));
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ error: "This approval path is only for child devices." });
  });
});
