import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "../../app/api/kid/submissions/route";
import { getConfiguredSiteUrl } from "../../lib/supabase/auth-redirect";
import { readDeviceCredentialFromCookies } from "../../lib/supabase/device-credentials";
import { validateKidDeviceCredentialViaServiceStrict } from "../../lib/supabase/device-credential-registry";
import { createSupabaseServiceRoleClient } from "../../lib/supabase/server";

vi.mock("../../lib/supabase/auth-redirect", () => ({
  getConfiguredSiteUrl: vi.fn(() => new URL("https://jinglebuddy.test")),
}));
vi.mock("../../lib/supabase/device-credentials", () => ({
  readDeviceCredentialFromCookies: vi.fn(),
}));
vi.mock("../../lib/supabase/device-credential-registry", () => ({
  validateKidDeviceCredentialViaServiceStrict: vi.fn(),
}));
vi.mock("../../lib/supabase/server", () => ({
  createSupabaseServiceRoleClient: vi.fn(),
}));

const householdId = "11111111-1111-4111-8111-111111111111";
const deviceId = "22222222-2222-4222-8222-222222222222";
const missionId = "33333333-3333-4333-8333-333333333333";
const device = { deviceId, householdId };

function makeRequest(body: unknown = { missionId }, origin = "https://jinglebuddy.test") {
  return new Request("https://jinglebuddy.test/api/kid/submissions", {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/kid/submissions", () => {
  const rpc = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getConfiguredSiteUrl).mockReturnValue(new URL("https://jinglebuddy.test"));
    vi.mocked(readDeviceCredentialFromCookies).mockResolvedValue("opaque-device-token");
    vi.mocked(validateKidDeviceCredentialViaServiceStrict).mockResolvedValue(device);
    rpc.mockResolvedValue({ data: "44444444-4444-4444-8444-444444444444", error: null });
    vi.mocked(createSupabaseServiceRoleClient).mockReturnValue({ rpc } as never);
  });

  it("submits through the narrow service operation using only trusted device context", async () => {
    const response = await POST(makeRequest());

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ submitted: true });
    expect(validateKidDeviceCredentialViaServiceStrict).toHaveBeenCalledWith(
      { rpc },
      "opaque-device-token",
    );
    expect(rpc).toHaveBeenCalledWith("submit_mission_for_device", {
      p_device_id: deviceId,
      p_household_id: householdId,
      p_mission_id: missionId,
    });
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("rejects cross-origin requests before reading or validating a device", async () => {
    const response = await POST(makeRequest({ missionId }, "https://attacker.test"));
    expect(response.status).toBe(403);
    expect(readDeviceCredentialFromCookies).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("rejects forged household, child, device, actor, role, points, or status fields", async () => {
    const response = await POST(makeRequest({
      missionId,
      householdId,
      childId: "55555555-5555-4555-8555-555555555555",
      deviceId,
      userId: "attacker",
      role: "parent",
      points: 100,
      status: "approved",
    }));
    expect(response.status).toBe(400);
    expect(readDeviceCredentialFromCookies).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("rejects a missing device credential", async () => {
    vi.mocked(readDeviceCredentialFromCookies).mockResolvedValue(null);
    const response = await POST(makeRequest());
    expect(response.status).toBe(401);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("rejects an invalid, revoked, or parent-mode device credential", async () => {
    vi.mocked(validateKidDeviceCredentialViaServiceStrict).mockResolvedValue(null);
    const response = await POST(makeRequest());
    expect(response.status).toBe(401);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("returns conflict for duplicate, pending, or terminal submissions", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "P0001" } });
    const response = await POST(makeRequest());
    expect(response.status).toBe(409);
  });

  it("rejects a mission outside the trusted household or without an assigned child", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "42501" } });
    const response = await POST(makeRequest());
    expect(response.status).toBe(403);
  });

  it("fails closed when verifier, configuration, or database operations fail", async () => {
    vi.mocked(validateKidDeviceCredentialViaServiceStrict).mockRejectedValue(new Error("RPC down"));
    const response = await POST(makeRequest());
    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("fails closed when the submission RPC is unavailable", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "XX000" } });
    const response = await POST(makeRequest());
    expect(response.status).toBe(503);
  });

  it("fails closed when the database returns no confirmed submission identifier", async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    const response = await POST(makeRequest());
    expect(response.status).toBe(503);
  });

  it("fails closed when site configuration is unavailable", async () => {
    vi.mocked(getConfiguredSiteUrl).mockImplementation(() => {
      throw new Error("missing site URL");
    });
    const response = await POST(makeRequest());
    expect(response.status).toBe(503);
    expect(readDeviceCredentialFromCookies).not.toHaveBeenCalled();
  });
});
