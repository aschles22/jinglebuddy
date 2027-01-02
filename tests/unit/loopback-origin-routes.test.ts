import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

vi.mock("@/lib/supabase/device-pairing-registry", () => ({
  createDevicePairingRequest: vi.fn(async () => ({
    requestId: "00000000-0000-4000-8000-000000000001",
    rawToken: "token-value-long-enough",
    expiresAt: "2030-01-01T00:05:00.000Z",
  })),
  bindPendingPairingRequestHousehold: vi.fn(async () => true),
}));
vi.mock("@/lib/supabase/session-lifecycle", () => ({
  resolveAuthenticatedAdultWithSession: vi.fn(async () => null),
}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServiceRoleClient: vi.fn(() => ({})),
  createSupabaseServerClient: vi.fn(async () => ({})),
}));

import { POST as createPairing } from "@/app/api/devices/pairing-request/route";

const originalSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;

afterEach(() => {
  if (originalSiteUrl === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
  else process.env.NEXT_PUBLIC_SITE_URL = originalSiteUrl;
  vi.unstubAllEnvs();
});

function pairingRequest(origin?: string) {
  return new Request("http://localhost:3000/api/devices/pairing-request", {
    method: "POST",
    headers: {
      ...(origin ? { origin } : {}),
      "content-type": "application/json",
    },
    body: JSON.stringify({
      intendedMode: "parent",
      displayName: "Office tablet",
      installationId: "A".repeat(43),
    }),
  });
}

describe("default local loopback origins on pairing-request", () => {
  it.each(["http://127.0.0.1:3000", "http://localhost:3000"])(
    "accepts %s with the default local SITE_URL",
    async (origin) => {
      process.env.NEXT_PUBLIC_SITE_URL = "http://127.0.0.1:3000";
      vi.stubEnv("NODE_ENV", "development");
      const response = await createPairing(pairingRequest(origin));
      expect(response.status).toBe(200);
    },
  );

  it.each(["http://127.0.0.1:3000", "http://localhost:3000"])(
    "accepts %s when a local loopback SITE_URL is served with NODE_ENV=production",
    async (origin) => {
      process.env.NEXT_PUBLIC_SITE_URL = "http://127.0.0.1:3000";
      vi.stubEnv("NODE_ENV", "production");
      const response = await createPairing(pairingRequest(origin));
      expect(response.status).toBe(200);
    },
  );

  it("rejects a missing Origin", async () => {
    process.env.NEXT_PUBLIC_SITE_URL = "http://127.0.0.1:3000";
    vi.stubEnv("NODE_ENV", "development");
    const response = await createPairing(pairingRequest());
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({
      error: "Invalid request origin: missing Origin header.",
    });
  });

  it("rejects an unlisted Origin", async () => {
    process.env.NEXT_PUBLIC_SITE_URL = "http://127.0.0.1:3000";
    vi.stubEnv("NODE_ENV", "development");
    const response = await createPairing(pairingRequest("https://attacker.example"));
    expect(response.status).toBe(403);
  });
});
