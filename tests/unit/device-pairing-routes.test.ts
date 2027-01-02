import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  getConfiguredSiteUrl: vi.fn(() => new URL("https://app.example.test")),
  createDevicePairingRequest: vi.fn(),
  claimDevicePairingRequest: vi.fn(),
  revokeDeviceAfterFailedClaim: vi.fn(),
  approveDevicePairingRequest: vi.fn(),
  previewDevicePairingRequest: vi.fn(),
  listHouseholdDevices: vi.fn(),
  listHouseholdPairingRequests: vi.fn(),
  bindPendingPairingRequestHousehold: vi.fn(),
  resolveAuthenticatedAdultWithSession: vi.fn(),
  revokeHouseholdDevice: vi.fn(),
  writeDeviceCredentialCookie: vi.fn(),
  readAdultSessionKeyFromCookies: vi.fn(),
  resolveParentPinContext: vi.fn(),
  createSupabaseServerClient: vi.fn(async () => ({})),
  createSupabaseServiceRoleClient: vi.fn(() => ({ rpc: vi.fn() })),
}));

vi.mock("@/lib/supabase/auth-redirect", () => ({
  getConfiguredSiteUrl: mocks.getConfiguredSiteUrl,
}));
vi.mock("@/lib/supabase/device-pairing-registry", () => ({
  createDevicePairingRequest: mocks.createDevicePairingRequest,
  claimDevicePairingRequest: mocks.claimDevicePairingRequest,
  revokeDeviceAfterFailedClaim: mocks.revokeDeviceAfterFailedClaim,
  approveDevicePairingRequest: mocks.approveDevicePairingRequest,
  previewDevicePairingRequest: mocks.previewDevicePairingRequest,
  listHouseholdDevices: mocks.listHouseholdDevices,
  listHouseholdPairingRequests: mocks.listHouseholdPairingRequests,
  bindPendingPairingRequestHousehold: mocks.bindPendingPairingRequestHousehold,
}));
vi.mock("@/lib/supabase/parent-step-up-policy", () => ({
  enforceParentStepUpIfRequired: vi.fn(async () => true),
  parentStepUpRequiredResponse: vi.fn(),
}));
vi.mock("@/lib/supabase/household-notifications", () => ({
  recordHouseholdSecurityEvent: vi.fn(),
}));
vi.mock("@/lib/supabase/device-credentials", () => ({
  writeDeviceCredentialCookie: mocks.writeDeviceCredentialCookie,
  revokeHouseholdDevice: mocks.revokeHouseholdDevice,
}));
vi.mock("@/lib/supabase/session-lifecycle", () => ({
  readAdultSessionKeyFromCookies: mocks.readAdultSessionKeyFromCookies,
  resolveAuthenticatedAdultWithSession: mocks.resolveAuthenticatedAdultWithSession,
}));
vi.mock("@/lib/supabase/parent-pin-context", () => ({
  resolveParentPinContext: mocks.resolveParentPinContext,
}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: mocks.createSupabaseServerClient,
  createSupabaseServiceRoleClient: mocks.createSupabaseServiceRoleClient,
}));

import { POST as createPairing } from "@/app/api/devices/pairing-request/route";
import { POST as claimPairing } from "@/app/api/devices/pairing-claim/route";
import { POST as approvePairing } from "@/app/api/parent/devices/pairing-approve/route";
import { GET as listDevices } from "@/app/api/parent/devices/route";
import { POST as revokeDevice } from "@/app/api/parent/devices/revoke/route";

function jsonRequest(url: string, body: unknown, origin = "https://app.example.test") {
  return new Request(url, {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("device pairing routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getConfiguredSiteUrl.mockReturnValue(new URL("https://app.example.test"));
    mocks.resolveAuthenticatedAdultWithSession.mockResolvedValue(null);
    mocks.listHouseholdPairingRequests.mockResolvedValue([]);
  });

  it("rejects pairing-request without strict origin", async () => {
    const res = await createPairing(
      jsonRequest(
        "https://app.example.test/api/devices/pairing-request",
        { intendedMode: "kid" },
        "https://evil.test",
      ),
    );
    expect(res.status).toBe(403);
  });

  it("creates pairing request for unpaired device", async () => {
    mocks.createDevicePairingRequest.mockResolvedValue({
      requestId: "req-1",
      rawToken: "token-value-long-enough",
      expiresAt: "2030-01-01T00:00:00.000Z",
    });
    const res = await createPairing(
      jsonRequest("https://app.example.test/api/devices/pairing-request", {
        intendedMode: "kid",
        displayName: "Tablet",
        installationId: "A".repeat(43),
      }),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.requestId).toBe("req-1");
    expect(body.token).toBe("token-value-long-enough");
    expect(body.intendedMode).toBe("kid");
  });

  it("claims approved pairing and sets device cookie", async () => {
    mocks.claimDevicePairingRequest.mockResolvedValue({
      deviceId: "dev-1",
      householdId: "hh-1",
      intendedMode: "kid",
      rawCredential: "cred-long-enough-value",
    });
    const res = await claimPairing(
      jsonRequest("https://app.example.test/api/devices/pairing-claim", {
        token: "token-value-long-enough",
      }),
    );
    expect(res.status).toBe(200);
    expect(mocks.writeDeviceCredentialCookie).toHaveBeenCalledWith("cred-long-enough-value");
    const body = await res.json();
    expect(body.deviceId).toBe("dev-1");
  });

  it("compensates a failed cookie write by revoking the claimed credential", async () => {
    mocks.claimDevicePairingRequest.mockResolvedValue({
      deviceId: "dev-claim-failure",
      householdId: "hh-1",
      intendedMode: "kid",
      rawCredential: "cred-long-enough-value",
    });
    mocks.writeDeviceCredentialCookie.mockRejectedValue(new Error("cookie store unavailable"));
    mocks.revokeDeviceAfterFailedClaim.mockResolvedValue(true);
    const res = await claimPairing(jsonRequest("https://app.example.test/api/devices/pairing-claim", {
      token: "token-value-long-enough",
    }));
    expect(res.status).toBe(503);
    expect(mocks.revokeDeviceAfterFailedClaim).toHaveBeenCalledWith(
      expect.anything(), "dev-claim-failure",
    );
  });

  it("approve requires application session", async () => {
    mocks.readAdultSessionKeyFromCookies.mockResolvedValue(null);
    const res = await approvePairing(
      jsonRequest("https://app.example.test/api/parent/devices/pairing-approve", {
        householdId: "00000000-0000-4000-8000-000000000001",
        requestId: "00000000-0000-4000-8000-000000000002",
        token: "token-value-long-enough",
      }),
    );
    expect(res.status).toBe(401);
  });

  it("approve succeeds for verified household adult", async () => {
    mocks.readAdultSessionKeyFromCookies.mockResolvedValue("session-key-long-enough");
    mocks.resolveParentPinContext.mockResolvedValue({
      userId: "user-1",
      householdId: "00000000-0000-4000-8000-000000000001",
    });
    mocks.previewDevicePairingRequest.mockResolvedValue({
      requestId: "00000000-0000-4000-8000-000000000002",
      intendedMode: "parent",
      displayName: "Office tablet",
      expiresAt: "2026-12-31T04:00:00Z",
      status: "pending",
    });
    mocks.approveDevicePairingRequest.mockResolvedValue(true);
    const res = await approvePairing(
      jsonRequest("https://app.example.test/api/parent/devices/pairing-approve", {
        householdId: "00000000-0000-4000-8000-000000000001",
        requestId: "00000000-0000-4000-8000-000000000002",
        token: "token-value-long-enough",
      }),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ approved: true });
  });

  it("lists devices for authorized adult", async () => {
    mocks.readAdultSessionKeyFromCookies.mockResolvedValue("session-key-long-enough");
    mocks.resolveParentPinContext.mockResolvedValue({
      userId: "user-1",
      householdId: "00000000-0000-4000-8000-000000000001",
    });
    mocks.listHouseholdDevices.mockResolvedValue([
      {
        deviceId: "dev-1",
        displayName: "Tablet",
        intendedMode: "kid",
        createdAt: "2030-01-01T00:00:00.000Z",
        lastSeenAt: null,
        rollingExpiresAt: "2030-02-01T00:00:00.000Z",
        absoluteExpiresAt: "2030-04-01T00:00:00.000Z",
        revokedAt: null,
        pairedByUserId: "user-1",
      },
    ]);
    const res = await listDevices(
      new Request(
        "https://app.example.test/api/parent/devices?householdId=00000000-0000-4000-8000-000000000001",
        { headers: { origin: "https://app.example.test" } },
      ),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.devices).toHaveLength(1);
    expect(body.devices[0].revoked).toBe(false);
  });

  it("revokes device through parent endpoint", async () => {
    mocks.readAdultSessionKeyFromCookies.mockResolvedValue("session-key-long-enough");
    mocks.resolveParentPinContext.mockResolvedValue({
      userId: "user-1",
      householdId: "00000000-0000-4000-8000-000000000001",
    });
    mocks.revokeHouseholdDevice.mockResolvedValue(true);
    const res = await revokeDevice(
      jsonRequest("https://app.example.test/api/parent/devices/revoke", {
        householdId: "00000000-0000-4000-8000-000000000001",
        deviceId: "00000000-0000-4000-8000-000000000099",
      }),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      revoked: true,
      deviceId: "00000000-0000-4000-8000-000000000099",
    });
  });

  it.each(["approve", "list", "revoke"])("%s refuses a signed-in browser that is not a trusted device", async (action) => {
    mocks.readAdultSessionKeyFromCookies.mockResolvedValue("session-key-long-enough");
    mocks.resolveParentPinContext.mockResolvedValue(null);
    const householdId = "00000000-0000-4000-8000-000000000001";
    const otherId = "00000000-0000-4000-8000-000000000002";
    const base = "https://app.example.test/api/parent/devices";
    const res =
      action === "approve"
        ? await approvePairing(jsonRequest(`${base}/pairing-approve`, { householdId, requestId: otherId, token: "token-value-long-enough" }))
        : action === "list"
          ? await listDevices(new Request(`${base}?householdId=${householdId}`))
          : await revokeDevice(jsonRequest(`${base}/revoke`, { householdId, deviceId: otherId }));
    expect(res.status).toBe(403);
    expect(mocks.approveDevicePairingRequest).not.toHaveBeenCalled();
    expect(mocks.listHouseholdDevices).not.toHaveBeenCalled();
    expect(mocks.revokeHouseholdDevice).not.toHaveBeenCalled();
  });
});
