import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  getConfiguredSiteUrl: vi.fn(() => new URL("https://app.example.test")),
  claimDevicePairingRequest: vi.fn(),
  revokeDeviceAfterFailedClaim: vi.fn(),
  writeDeviceCredentialCookie: vi.fn(),
  createSupabaseServiceRoleClient: vi.fn(() => ({ rpc: vi.fn() })),
}));

vi.mock("@/lib/supabase/auth-redirect", () => ({
  getConfiguredSiteUrl: mocks.getConfiguredSiteUrl,
}));
vi.mock("@/lib/supabase/device-pairing-registry", () => ({
  claimDevicePairingRequest: mocks.claimDevicePairingRequest,
  revokeDeviceAfterFailedClaim: mocks.revokeDeviceAfterFailedClaim,
}));
vi.mock("@/lib/supabase/device-credentials", () => ({
  writeDeviceCredentialCookie: mocks.writeDeviceCredentialCookie,
}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServiceRoleClient: mocks.createSupabaseServiceRoleClient,
}));
vi.mock("@/lib/supabase/household-notifications", () => ({
  recordHouseholdSecurityEvent: vi.fn(),
}));

import { POST } from "@/app/api/kid/pairing-claim/route";

function request(body: unknown, origin = "https://app.example.test") {
  return new Request("https://app.example.test/api/kid/pairing-claim", {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("Kid Mode pairing claim route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getConfiguredSiteUrl.mockReturnValue(new URL("https://app.example.test"));
  });

  it("claims only a Kid Mode request and sets the HttpOnly credential cookie", async () => {
    mocks.claimDevicePairingRequest.mockResolvedValue({
      deviceId: "device-1",
      householdId: "household-1",
      intendedMode: "kid",
      rawCredential: "opaque-device-credential",
    });

    const response = await POST(request({ token: "one-time-pairing-token" }));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      paired: true,
      deviceId: "device-1",
      intendedMode: "kid",
    });
    expect(mocks.writeDeviceCredentialCookie).toHaveBeenCalledWith(
      "opaque-device-credential",
    );
  });

  it("revokes a claimed parent-mode credential instead of installing it in Kid Mode", async () => {
    mocks.claimDevicePairingRequest.mockResolvedValue({
      deviceId: "parent-device-1",
      householdId: "household-1",
      intendedMode: "parent",
      rawCredential: "parent-device-credential",
    });
    mocks.revokeDeviceAfterFailedClaim.mockResolvedValue(true);

    const response = await POST(request({ token: "parent-pairing-token-value" }));

    expect(response.status).toBe(409);
    expect(mocks.revokeDeviceAfterFailedClaim).toHaveBeenCalledWith(
      expect.anything(),
      "parent-device-1",
    );
    expect(mocks.writeDeviceCredentialCookie).not.toHaveBeenCalled();
  });

  it("compensates a failed Kid Mode cookie write", async () => {
    mocks.claimDevicePairingRequest.mockResolvedValue({
      deviceId: "kid-device-1",
      householdId: "household-1",
      intendedMode: "kid",
      rawCredential: "kid-device-credential",
    });
    mocks.writeDeviceCredentialCookie.mockRejectedValue(new Error("cookie unavailable"));
    mocks.revokeDeviceAfterFailedClaim.mockResolvedValue(true);

    const response = await POST(request({ token: "kid-pairing-token-value" }));

    expect(response.status).toBe(503);
    expect(mocks.revokeDeviceAfterFailedClaim).toHaveBeenCalledWith(
      expect.anything(),
      "kid-device-1",
    );
  });

  it("fails closed if compensation fails", async () => {
    mocks.claimDevicePairingRequest.mockResolvedValue({
      deviceId: "kid-device-2",
      householdId: "household-1",
      intendedMode: "kid",
      rawCredential: "kid-device-credential",
    });
    mocks.writeDeviceCredentialCookie.mockRejectedValue(new Error("cookie unavailable"));
    mocks.revokeDeviceAfterFailedClaim.mockResolvedValue(false);

    const response = await POST(request({ token: "kid-pairing-token-value" }));

    expect(response.status).toBe(503);
    expect(mocks.writeDeviceCredentialCookie).toHaveBeenCalled();
  });

  it("rejects malformed and cross-origin requests before claiming", async () => {
    const malformed = await POST(request({ token: "short" }));
    const crossOrigin = await POST(request(
      { token: "one-time-pairing-token" },
      "https://attacker.example",
    ));

    expect(malformed.status).toBe(400);
    expect(crossOrigin.status).toBe(403);
    expect(mocks.claimDevicePairingRequest).not.toHaveBeenCalled();
  });
});
