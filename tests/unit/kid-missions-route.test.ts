import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getConfiguredSiteUrl: vi.fn(() => new URL("https://jinglebuddy.test")),
  loadKidHouseholdState: vi.fn(),
  readDeviceCredentialFromCookies: vi.fn(),
  createSupabaseServiceRoleClient: vi.fn(() => ({ rpc: vi.fn() })),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/auth-redirect", () => ({ getConfiguredSiteUrl: mocks.getConfiguredSiteUrl }));
vi.mock("@/lib/kid-mode/household", () => ({ loadKidHouseholdState: mocks.loadKidHouseholdState }));
vi.mock("@/lib/supabase/device-credentials", () => ({
  readDeviceCredentialFromCookies: mocks.readDeviceCredentialFromCookies,
}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServiceRoleClient: mocks.createSupabaseServiceRoleClient,
}));

import { POST } from "@/app/api/kid/missions/route";

function post(origin = "https://jinglebuddy.test") {
  return new Request("https://jinglebuddy.test/api/kid/missions", {
    method: "POST",
    headers: { origin },
  });
}

describe("POST /api/kid/missions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getConfiguredSiteUrl.mockReturnValue(new URL("https://jinglebuddy.test"));
  });

  it("rejects a missing Origin", async () => {
    const response = await POST(new Request("https://jinglebuddy.test/api/kid/missions", { method: "POST" }));
    expect(response.status).toBe(403);
    expect(mocks.loadKidHouseholdState).not.toHaveBeenCalled();
  });

  it("returns household missions for a paired kid device", async () => {
    mocks.loadKidHouseholdState.mockResolvedValue({
      householdId: "11111111-1111-4111-8111-111111111111",
      deviceId: "dev-1",
      householdPoints: 15,
      children: [{ id: "child-1", nickname: "Snowflake", avatarKey: "snowflake", points: 15 }],
      missions: [],
    });
    const response = await POST(post());
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ householdPoints: 15 });
  });

  it("fails closed when the device is unpaired", async () => {
    mocks.loadKidHouseholdState.mockResolvedValue(null);
    mocks.readDeviceCredentialFromCookies.mockResolvedValue(null);
    const response = await POST(post());
    expect(response.status).toBe(401);
  });
});
