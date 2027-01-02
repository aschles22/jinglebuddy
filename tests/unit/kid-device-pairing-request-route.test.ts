import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  getConfiguredSiteUrl: vi.fn(() => new URL("https://app.example.test")),
  createDevicePairingRequest: vi.fn(),
  createSupabaseServiceRoleClient: vi.fn(() => ({ rpc: vi.fn() })),
}));

vi.mock("@/lib/supabase/auth-redirect", () => ({
  getConfiguredSiteUrl: mocks.getConfiguredSiteUrl,
}));
vi.mock("@/lib/supabase/device-pairing-registry", () => ({
  createDevicePairingRequest: mocks.createDevicePairingRequest,
}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServiceRoleClient: mocks.createSupabaseServiceRoleClient,
}));

import { POST } from "@/app/api/kid/pairing-request/route";

function request(body: unknown, headers: Record<string, string> = {}) {
  return new Request("https://app.example.test/api/kid/pairing-request", {
    method: "POST",
    headers: {
      origin: "https://app.example.test",
      "content-type": "application/json",
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

describe("Kid Mode pairing request route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getConfiguredSiteUrl.mockReturnValue(new URL("https://app.example.test"));
  });

  it("creates only a Kid Mode request and returns the one-time token", async () => {
    mocks.createDevicePairingRequest.mockResolvedValue({
      requestId: "00000000-0000-4000-8000-000000000001",
      rawToken: "one-time-pairing-token",
      expiresAt: "2030-01-01T00:05:00.000Z",
    });

    const response = await POST(request({
      installationId: "A".repeat(43),
      displayName: "Family tablet",
    }));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      requestId: "00000000-0000-4000-8000-000000000001",
      token: "one-time-pairing-token",
      expiresAt: "2030-01-01T00:05:00.000Z",
      intendedMode: "kid",
    });
    expect(mocks.createDevicePairingRequest).toHaveBeenCalledWith(
      expect.anything(),
      "kid",
      expect.objectContaining({
        installationId: "A".repeat(43),
        displayName: "Family tablet",
      }),
    );
  });

  it("rejects caller attempts to select parent mode or supply authority selectors", async () => {
    const response = await POST(request({
      installationId: "A".repeat(43),
      intendedMode: "parent",
      householdId: "00000000-0000-4000-8000-000000000001",
    }));

    expect(response.status).toBe(400);
    expect(mocks.createDevicePairingRequest).not.toHaveBeenCalled();
  });

  it("rejects malformed installation identity", async () => {
    const response = await POST(request({ installationId: "not-random-enough" }));
    expect(response.status).toBe(400);
    expect(mocks.createDevicePairingRequest).not.toHaveBeenCalled();
  });

  it("rejects a missing Origin before creating a request", async () => {
    const response = await POST(new Request("https://app.example.test/api/kid/pairing-request", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ installationId: "A".repeat(43) }),
    }));
    expect(response.status).toBe(403);
    expect(mocks.createDevicePairingRequest).not.toHaveBeenCalled();
  });

  it("rejects a cross-origin request", async () => {
    const response = await POST(request(
      { installationId: "A".repeat(43) },
      { origin: "https://attacker.example" },
    ));
    expect(response.status).toBe(403);
    expect(mocks.createDevicePairingRequest).not.toHaveBeenCalled();
  });

  it("uses trusted ingress identity and ignores caller-controlled forwarding headers", async () => {
    mocks.createDevicePairingRequest.mockResolvedValue({
      requestId: "request-id",
      rawToken: "one-time-pairing-token",
      expiresAt: "2030-01-01T00:05:00.000Z",
    });

    await POST(request(
      { installationId: "A".repeat(43) },
      {
        "cf-connecting-ip": "198.51.100.10",
        "x-forwarded-for": "203.0.113.99",
        "x-real-ip": "203.0.113.100",
      },
    ));

    expect(mocks.createDevicePairingRequest).toHaveBeenCalledWith(
      expect.anything(),
      "kid",
      expect.objectContaining({ rateBucketFingerprint: "198.51.100.10" }),
    );
  });
});
