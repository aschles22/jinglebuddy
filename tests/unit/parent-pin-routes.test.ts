import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST as establish } from "../../app/api/parent/pin/establish/route";
import { POST as verify } from "../../app/api/parent/pin/verify/route";
import { getConfiguredSiteUrl } from "../../lib/supabase/auth-redirect";
import { hashParentPin, verifyParentPin, writeParentStepUpCookie } from "../../lib/supabase/parent-pin";
import { resolveParentPinContext } from "../../lib/supabase/parent-pin-context";

vi.mock("../../lib/supabase/auth-redirect", () => ({
  getConfiguredSiteUrl: vi.fn(() => new URL("https://jinglebuddy.test")),
}));
vi.mock("../../lib/supabase/parent-pin", () => ({
  hashParentPin: vi.fn().mockResolvedValue("scrypt$1$16384$8$1$salt$digest"),
  verifyParentPin: vi.fn().mockResolvedValue(true),
  generateParentStepUpToken: vi.fn(() => "opaque-step-up-token"),
  hashParentStepUpToken: vi.fn(() => "\\\\x" + "a".repeat(64)),
  writeParentStepUpCookie: vi.fn(),
  PARENT_STEP_UP_TTL_SECONDS: 300,
}));
vi.mock("../../lib/supabase/parent-pin-context", () => ({
  resolveParentPinContext: vi.fn(),
}));
vi.mock("../../lib/supabase/parent-pin-request", () => ({
  parseParentPinEnvelope: vi.fn(async () => ({
    ok: true,
    householdId: "11111111-1111-4111-8111-111111111111",
    pin: "123456",
  })),
}));

const context = {
  userId: "22222222-2222-4222-8222-222222222222",
  householdId: "11111111-1111-4111-8111-111111111111",
  deviceId: "33333333-3333-4333-8333-333333333333",
  sessionKeyHash: "\\\\x" + "b".repeat(64),
  service: { rpc: vi.fn() },
};

function request(origin = "https://jinglebuddy.test") {
  return new Request("https://jinglebuddy.test/api/parent/pin", {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify({ householdId: context.householdId, pin: "123456" }),
  });
}

describe("parent PIN endpoints", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getConfiguredSiteUrl).mockReturnValue(new URL("https://jinglebuddy.test"));
    vi.mocked(resolveParentPinContext).mockResolvedValue(context as never);
    context.service.rpc.mockImplementation(async (name: string) => {
      if (name === "establish_parent_pin") return { data: 1, error: null };
      if (name === "reserve_parent_pin_attempt") {
        return { data: [{ allowed: true, retry_after_seconds: 0 }], error: null };
      }
      if (name === "get_parent_pin_hash") return { data: "encoded-pin-hash", error: null };
      if (name === "create_parent_step_up") return { data: "2026-12-30T15:00:00Z", error: null };
      return { data: null, error: null };
    });
  });

  it("establishes a PIN only through the verified server context", async () => {
    const response = await establish(request());
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ configured: true });
    expect(hashParentPin).toHaveBeenCalledWith("123456");
    expect(context.service.rpc).toHaveBeenCalledWith("establish_parent_pin", expect.objectContaining({
      p_user_id: context.userId,
      p_household_id: context.householdId,
      p_device_id: context.deviceId,
      p_session_key_hash: context.sessionKeyHash,
      p_password_hash: "scrypt$1$16384$8$1$salt$digest",
    }));
  });

  it("rejects cross-origin requests before resolving authorization", async () => {
    const response = await establish(request("https://attacker.test"));
    expect(response.status).toBe(403);
    expect(resolveParentPinContext).not.toHaveBeenCalled();
  });

  it("rejects a missing Origin before resolving authorization", async () => {
    const response = await establish(new Request("https://jinglebuddy.test/api/parent/pin", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ householdId: context.householdId, pin: "123456" }),
    }));
    expect(response.status).toBe(403);
    expect(resolveParentPinContext).not.toHaveBeenCalled();
  });

  it("does not replace an existing PIN through establishment", async () => {
    context.service.rpc.mockResolvedValueOnce({ data: null, error: { code: "23505" } });
    const response = await establish(request());
    expect(response.status).toBe(409);
  });

  it("issues a short-lived server step-up only after successful verification", async () => {
    const response = await verify(request());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ verified: true, expiresInSeconds: 300 });
    expect(context.service.rpc).toHaveBeenCalledWith("record_parent_pin_success", {
      p_user_id: context.userId, p_device_id: context.deviceId,
    });
    expect(context.service.rpc).toHaveBeenCalledWith("create_parent_step_up", expect.objectContaining({
      p_user_id: context.userId,
      p_household_id: context.householdId,
      p_device_id: context.deviceId,
    }));
    expect(writeParentStepUpCookie).toHaveBeenCalledWith("opaque-step-up-token");
  });

  it("records an incorrect PIN and does not create step-up state", async () => {
    vi.mocked(verifyParentPin).mockResolvedValueOnce(false);
    const response = await verify(request());
    expect(response.status).toBe(401);
    expect(context.service.rpc).toHaveBeenCalledWith("record_parent_pin_failure", {
      p_user_id: context.userId, p_device_id: context.deviceId,
    });
    expect(context.service.rpc).not.toHaveBeenCalledWith("create_parent_step_up", expect.anything());
    expect(writeParentStepUpCookie).not.toHaveBeenCalled();
  });

  it("fails closed when the durable rate limiter denies a request", async () => {
    context.service.rpc.mockResolvedValueOnce({
      data: [{ allowed: false, retry_after_seconds: 42 }], error: null,
    });
    const response = await verify(request());
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("42");
    expect(context.service.rpc).not.toHaveBeenCalledWith("get_parent_pin_hash", expect.anything());
  });

  it("fails closed when rate-limit state is unavailable", async () => {
    context.service.rpc.mockResolvedValueOnce({ data: null, error: new Error("database down") });
    const response = await verify(request());
    expect(response.status).toBe(503);
    expect(verifyParentPin).not.toHaveBeenCalled();
  });

  it("does not return verifier material in the response", async () => {
    const response = await verify(request());
    const body = await response.text();
    expect(body).not.toContain("encoded-pin-hash");
    expect(body).not.toContain("123456");
  });
});
