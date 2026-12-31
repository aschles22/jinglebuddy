import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/parent/pin/status/route";
import { getConfiguredSiteUrl } from "@/lib/supabase/auth-redirect";
import { resolveParentPinContext } from "@/lib/supabase/parent-pin-context";

vi.mock("@/lib/supabase/auth-redirect", () => ({
  getConfiguredSiteUrl: vi.fn(() => new URL("https://jinglebuddy.test")),
}));
vi.mock("@/lib/supabase/parent-pin-context", () => ({
  resolveParentPinContext: vi.fn(),
}));

const context = {
  userId: "22222222-2222-4222-8222-222222222222",
  householdId: "11111111-1111-4111-8111-111111111111",
  deviceId: "33333333-3333-4333-8333-333333333333",
  sessionKeyHash: "\\\\x" + "b".repeat(64),
  service: { rpc: vi.fn() },
};

function request(householdId = context.householdId, origin?: string) {
  return new Request(`https://jinglebuddy.test/api/parent/pin/status?householdId=${householdId}`, {
    headers: origin ? { origin } : undefined,
  });
}

describe("GET /api/parent/pin/status", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getConfiguredSiteUrl).mockReturnValue(new URL("https://jinglebuddy.test"));
    vi.mocked(resolveParentPinContext).mockResolvedValue(context as never);
    context.service.rpc.mockResolvedValue({ data: "encoded-pin-hash", error: null });
  });

  it("reports whether a PIN is configured without returning verifier material", async () => {
    const response = await GET(request());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ configured: true });
    expect(context.service.rpc).toHaveBeenCalledWith("get_parent_pin_hash", { p_user_id: context.userId });
  });

  it("reports an unset PIN", async () => {
    context.service.rpc.mockResolvedValueOnce({ data: null, error: null });
    const response = await GET(request());
    expect(await response.json()).toEqual({ configured: false });
  });

  it("rejects an invalid household selector before resolving authorization", async () => {
    const response = await GET(request("not-a-uuid"));
    expect(response.status).toBe(400);
    expect(resolveParentPinContext).not.toHaveBeenCalled();
  });

  it("fails closed when the parent context cannot be verified", async () => {
    vi.mocked(resolveParentPinContext).mockResolvedValueOnce(null);
    const response = await GET(request());
    expect(response.status).toBe(403);
  });

  it("rejects a cross-origin request", async () => {
    const response = await GET(request(context.householdId, "https://attacker.test"));
    expect(response.status).toBe(403);
    expect(resolveParentPinContext).not.toHaveBeenCalled();
  });
});
