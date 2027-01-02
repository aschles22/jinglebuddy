import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  getConfiguredSiteUrl: vi.fn(() => new URL("https://jinglebuddy.test")),
  validateReturningDeviceCredential: vi.fn(),
  readDeviceCredentialFromCookies: vi.fn(),
  createSupabaseServiceRoleClient: vi.fn(),
}));

vi.mock("@/lib/supabase/auth-redirect", () => ({ getConfiguredSiteUrl: mocks.getConfiguredSiteUrl }));
vi.mock("@/lib/supabase/device-credentials", () => ({
  validateReturningDeviceCredential: mocks.validateReturningDeviceCredential,
  readDeviceCredentialFromCookies: mocks.readDeviceCredentialFromCookies,
}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServiceRoleClient: mocks.createSupabaseServiceRoleClient,
}));

import { POST } from "@/app/api/kid/device-context/route";

function post(origin = "https://jinglebuddy.test") {
  return new Request("https://jinglebuddy.test/api/kid/device-context", {
    method: "POST",
    headers: { origin },
  });
}

describe("kid device context", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("reports a revoked kid device as disconnected", async () => {
    mocks.validateReturningDeviceCredential.mockResolvedValue(null);
    mocks.readDeviceCredentialFromCookies.mockResolvedValue("revoked-kid-credential-value");
    mocks.createSupabaseServiceRoleClient.mockReturnValue({
      rpc: vi.fn().mockResolvedValue({ data: "revoked", error: null }),
    });
    const response = await POST(post());
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({
      disconnected: true,
      error: "This device was disconnected.",
    });
  });

  it("does not treat a revoked credential as an active Kid Mode device", async () => {
    mocks.validateReturningDeviceCredential.mockResolvedValue(null);
    mocks.readDeviceCredentialFromCookies.mockResolvedValue("revoked-kid-credential-value");
    mocks.createSupabaseServiceRoleClient.mockReturnValue({
      rpc: vi.fn().mockResolvedValue({ data: "revoked", error: null }),
    });
    const response = await POST(post());
    const body = await response.json();
    expect(response.status).toBe(401);
    expect(body.deviceId).toBeUndefined();
    expect(body.householdId).toBeUndefined();
  });

  it("fails closed when the revoked-status lookup returns an error", async () => {
    mocks.validateReturningDeviceCredential.mockResolvedValue(null);
    mocks.readDeviceCredentialFromCookies.mockResolvedValue("revoked-kid-credential-value");
    mocks.createSupabaseServiceRoleClient.mockReturnValue({
      rpc: vi.fn().mockResolvedValue({ data: null, error: { message: "lookup failed" } }),
    });
    const response = await POST(post());
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "Device context is temporarily unavailable." });
  });

  it("rejects a missing Origin before inspecting a revoked credential", async () => {
    const response = await POST(new Request("https://jinglebuddy.test/api/kid/device-context", {
      method: "POST",
    }));
    expect(response.status).toBe(403);
    expect(mocks.validateReturningDeviceCredential).not.toHaveBeenCalled();
  });
});
