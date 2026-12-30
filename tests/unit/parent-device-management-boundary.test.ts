import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getConfiguredSiteUrl: vi.fn(() => new URL("https://app.example.test")),
  readAdultSessionKeyFromCookies: vi.fn(),
  resolveActiveAdultHouseholdContext: vi.fn(),
  createSupabaseServerClient: vi.fn(async () => ({})),
  createSupabaseServiceRoleClient: vi.fn(() => ({})),
  cancelDevicePairingRequest: vi.fn(),
  renameHouseholdDevice: vi.fn(),
}));

vi.mock("@/lib/supabase/auth-redirect", () => ({ getConfiguredSiteUrl: mocks.getConfiguredSiteUrl }));
vi.mock("@/lib/supabase/session-lifecycle", () => ({ readAdultSessionKeyFromCookies: mocks.readAdultSessionKeyFromCookies }));
vi.mock("@/lib/supabase/auth-session", () => ({ resolveActiveAdultHouseholdContext: mocks.resolveActiveAdultHouseholdContext }));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: mocks.createSupabaseServerClient,
  createSupabaseServiceRoleClient: mocks.createSupabaseServiceRoleClient,
}));
vi.mock("@/lib/supabase/device-pairing-registry", () => ({
  cancelDevicePairingRequest: mocks.cancelDevicePairingRequest,
  renameHouseholdDevice: mocks.renameHouseholdDevice,
}));

import { POST as cancel } from "@/app/api/parent/devices/pairing-cancel/route";
import { POST as rename } from "@/app/api/parent/devices/rename/route";

const householdId = "00000000-0000-4000-8000-000000000001";
const requestId = "00000000-0000-4000-8000-000000000002";
const deviceId = "00000000-0000-4000-8000-000000000003";
const context = { userId: "adult-a", householdId };

function post(path: string, body: unknown, origin = "https://app.example.test") {
  return new Request(`https://app.example.test${path}`, {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("parent device management API authorization boundaries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getConfiguredSiteUrl.mockReturnValue(new URL("https://app.example.test"));
    mocks.readAdultSessionKeyFromCookies.mockResolvedValue("verified-session-key");
    mocks.resolveActiveAdultHouseholdContext.mockResolvedValue(context);
    mocks.cancelDevicePairingRequest.mockResolvedValue(true);
    mocks.renameHouseholdDevice.mockResolvedValue(true);
  });

  it("rejects forged authority selectors on pairing cancellation before resolving context", async () => {
    const response = await cancel(post("/api/parent/devices/pairing-cancel", {
      householdId, requestId, userId: "attacker", role: "parent", intendedMode: "parent",
    }));
    expect(response.status).toBe(400);
    expect(mocks.resolveActiveAdultHouseholdContext).not.toHaveBeenCalled();
    expect(mocks.cancelDevicePairingRequest).not.toHaveBeenCalled();
  });

  it("rejects forged authority selectors on device rename before resolving context", async () => {
    const response = await rename(post("/api/parent/devices/rename", {
      householdId, deviceId, displayName: "Kitchen tablet", userId: "attacker", role: "parent",
    }));
    expect(response.status).toBe(400);
    expect(mocks.resolveActiveAdultHouseholdContext).not.toHaveBeenCalled();
    expect(mocks.renameHouseholdDevice).not.toHaveBeenCalled();
  });

  it("requires a server-verified adult session for cancellation", async () => {
    mocks.readAdultSessionKeyFromCookies.mockResolvedValue(null);
    const response = await cancel(post("/api/parent/devices/pairing-cancel", { householdId, requestId }));
    expect(response.status).toBe(401);
    expect(mocks.cancelDevicePairingRequest).not.toHaveBeenCalled();
  });

  it("fails closed when active household membership cannot be verified for rename", async () => {
    mocks.resolveActiveAdultHouseholdContext.mockResolvedValue(null);
    const response = await rename(post("/api/parent/devices/rename", { householdId, deviceId, displayName: "Kitchen tablet" }));
    expect(response.status).toBe(403);
    expect(mocks.renameHouseholdDevice).not.toHaveBeenCalled();
  });

  it("rejects cross-origin cancellation before reading authorization context", async () => {
    const response = await cancel(post("/api/parent/devices/pairing-cancel", { householdId, requestId }, "https://attacker.test"));
    expect(response.status).toBe(403);
    expect(mocks.readAdultSessionKeyFromCookies).not.toHaveBeenCalled();
  });

  it("passes only server-derived adult and household context to cancellation", async () => {
    const response = await cancel(post("/api/parent/devices/pairing-cancel", { householdId, requestId }));
    expect(response.status).toBe(200);
    expect(mocks.cancelDevicePairingRequest).toHaveBeenCalledWith(
      expect.anything(), context.userId, "verified-session-key", context.householdId, requestId,
    );
  });

  it("passes only server-derived adult and household context to rename", async () => {
    const response = await rename(post("/api/parent/devices/rename", { householdId, deviceId, displayName: "Kitchen tablet" }));
    expect(response.status).toBe(200);
    expect(mocks.renameHouseholdDevice).toHaveBeenCalledWith(
      expect.anything(), context.userId, "verified-session-key", context.householdId, deviceId, "Kitchen tablet",
    );
  });
});
