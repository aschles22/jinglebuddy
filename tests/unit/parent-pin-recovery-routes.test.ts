import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST as requestRecovery } from "../../app/api/parent/pin/recovery/request/route";
import { GET as listRecovery } from "../../app/api/parent/pin/recovery/requests/route";
import { POST as approveRecovery } from "../../app/api/parent/pin/recovery/approve/route";
import { POST as completeRecovery } from "../../app/api/parent/pin/recovery/complete/route";
import { POST as cancelRecovery } from "../../app/api/parent/pin/recovery/cancel/route";
import { GET as listNotifications } from "../../app/api/parent/pin/recovery/notifications/route";
import { getConfiguredSiteUrl } from "../../lib/supabase/auth-redirect";
import { resolveParentPinContext } from "../../lib/supabase/parent-pin-context";
import { hashParentPin } from "../../lib/supabase/parent-pin";
import {
  hashParentPinRecoveryToken,
  writeParentPinRecoveryCookie,
  clearParentPinRecoveryCookie,
} from "../../lib/supabase/parent-pin-recovery";
import { clearParentStepUpCookie } from "../../lib/supabase/parent-pin";
import { createSupabaseServiceRoleClient } from "../../lib/supabase/server";

vi.mock("../../lib/supabase/auth-redirect", () => ({
  getConfiguredSiteUrl: vi.fn(() => new URL("https://jinglebuddy.test")),
}));
vi.mock("../../lib/supabase/parent-pin-context", () => ({
  resolveParentPinContext: vi.fn(),
}));
vi.mock("../../lib/supabase/parent-pin", () => ({
  hashParentPin: vi.fn().mockResolvedValue("scrypt$1$16384$8$1$salt$digest"),
  clearParentStepUpCookie: vi.fn(),
}));
vi.mock("../../lib/supabase/parent-pin-recovery", () => ({
  generateParentPinRecoveryToken: vi.fn(() => "opaque-recovery-token-12345678901234567890"),
  hashParentPinRecoveryToken: vi.fn(() => "\\\\x" + "a".repeat(64)),
  writeParentPinRecoveryCookie: vi.fn(),
  readParentPinRecoveryToken: vi.fn(async () => "opaque-recovery-token-12345678901234567890"),
  clearParentPinRecoveryCookie: vi.fn(),
}));
vi.mock("../../lib/supabase/server", () => ({
  createSupabaseServiceRoleClient: vi.fn(),
}));
vi.mock("../../lib/supabase/parent-step-up-policy", () => ({
  enforceParentStepUpIfRequired: vi.fn(async () => true),
  parentStepUpRequiredResponse: vi.fn(),
}));
vi.mock("../../lib/supabase/household-notifications", () => ({
  recordHouseholdSecurityEvent: vi.fn(),
}));

const householdId = "11111111-1111-4111-8111-111111111111";
const requestId = "22222222-2222-4222-8222-222222222222";
const context = {
  userId: "33333333-3333-4333-8333-333333333333",
  householdId,
  deviceId: "44444444-4444-4444-8444-444444444444",
  sessionKeyHash: "\\\\x" + "b".repeat(64),
  service: { rpc: vi.fn() },
};
const service = { rpc: vi.fn() };

function post(body: unknown, origin = "https://jinglebuddy.test") {
  return new Request("https://jinglebuddy.test/api/parent/pin/recovery", {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("trusted-device parent PIN recovery routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getConfiguredSiteUrl).mockReturnValue(new URL("https://jinglebuddy.test"));
    vi.mocked(resolveParentPinContext).mockResolvedValue(context as never);
    vi.mocked(createSupabaseServiceRoleClient).mockReturnValue(service as never);
    service.rpc.mockImplementation(async (name: string) => {
      if (name === "create_parent_pin_recovery_request") {
        return { data: [{ request_id: requestId, expires_at: "2026-12-30T18:15:00Z" }], error: null };
      }
      if (name === "reserve_parent_pin_recovery_completion_attempt") {
        return { data: [{ allowed: true, retry_after_seconds: 0 }], error: null };
      }
      if (name === "complete_parent_pin_recovery") return { data: 2, error: null };
      if (name === "list_parent_pin_recovery_notifications") {
        return { data: [{ event_type: "requested", request_id: requestId, device_id: context.deviceId, occurred_at: "2026-12-30T18:00:00Z" }], error: null };
      }
      if (name === "list_parent_pin_recovery_requests") {
        return { data: [{ request_id: requestId, created_at: "2026-12-30T18:00:00Z", expires_at: "2026-12-30T18:15:00Z", requesting_device_id: "55555555-5555-4555-8555-555555555555", requesting_device_name: "Parent phone" }], error: null };
      }
      return { data: true, error: null };
    });
  });

  it("creates a recovery request only after resolving parent context", async () => {
    const response = await requestRecovery(post({ householdId }));
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({
      requestId,
      approvalRequiredOnAnotherTrustedDevice: true,
    });
    expect(service.rpc).toHaveBeenCalledWith("create_parent_pin_recovery_request", expect.objectContaining({
      p_user_id: context.userId,
      p_household_id: householdId,
      p_device_id: context.deviceId,
      p_session_key_hash: context.sessionKeyHash,
    }));
    expect(hashParentPinRecoveryToken).toHaveBeenCalledWith("opaque-recovery-token-12345678901234567890");
    expect(writeParentPinRecoveryCookie).toHaveBeenCalled();
  });

  it("rejects cross-origin recovery requests before resolving context", async () => {
    const response = await requestRecovery(post({ householdId }, "https://attacker.test"));
    expect(response.status).toBe(403);
    expect(resolveParentPinContext).not.toHaveBeenCalled();
  });

  it("lists only server-returned same-adult pending requests on the second device", async () => {
    const response = await listRecovery(new Request(
      `https://jinglebuddy.test/api/parent/pin/recovery/requests?householdId=${householdId}`,
    ));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ requests: [{ requestId, requestingDeviceName: "Parent phone" }] });
  });

  it("polls non-secret household recovery notifications", async () => {
    const response = await listNotifications(new Request(
      `https://jinglebuddy.test/api/parent/pin/recovery/notifications?householdId=${householdId}`,
    ));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      notifications: [{ event: "requested", requestId }],
    });
    expect(service.rpc).toHaveBeenCalledWith("list_parent_pin_recovery_notifications", expect.objectContaining({
      p_user_id: context.userId,
      p_household_id: householdId,
      p_device_id: context.deviceId,
    }));
  });

  it("approves a request using the current device and adult session context", async () => {
    const response = await approveRecovery(post({ householdId, requestId }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ approved: true });
    expect(service.rpc).toHaveBeenCalledWith("approve_parent_pin_recovery_request", expect.objectContaining({
      p_user_id: context.userId,
      p_approving_device_id: context.deviceId,
      p_approving_session_key_hash: context.sessionKeyHash,
      p_request_id: requestId,
    }));
  });

  it("completes replacement PIN only with the requester cookie token", async () => {
    const response = await completeRecovery(post({ householdId, pin: "123456" }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ configured: true, recovered: true });
    expect(hashParentPin).toHaveBeenCalledWith("123456");
    expect(service.rpc).toHaveBeenCalledWith("complete_parent_pin_recovery", expect.objectContaining({
      p_user_id: context.userId,
      p_requesting_device_id: context.deviceId,
      p_password_hash: "scrypt$1$16384$8$1$salt$digest",
    }));
    expect(clearParentPinRecoveryCookie).toHaveBeenCalled();
    expect(clearParentStepUpCookie).toHaveBeenCalled();
  });

  it("rate-limits recovery completion before performing the expensive PIN hash", async () => {
    service.rpc.mockResolvedValueOnce({
      data: [{ allowed: false, retry_after_seconds: 27 }],
      error: null,
    });
    const response = await completeRecovery(post({ householdId, pin: "123456" }));
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("27");
    expect(hashParentPin).not.toHaveBeenCalled();
    expect(service.rpc).not.toHaveBeenCalledWith("complete_parent_pin_recovery", expect.anything());
  });

  it("cancels only the pending request bound to this device and session", async () => {
    const response = await cancelRecovery(post({ householdId }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ cancelled: true });
    expect(service.rpc).toHaveBeenCalledWith("cancel_parent_pin_recovery_request", expect.objectContaining({
      p_user_id: context.userId,
      p_device_id: context.deviceId,
      p_session_key_hash: context.sessionKeyHash,
    }));
    expect(clearParentPinRecoveryCookie).toHaveBeenCalled();
  });

  it("fails closed when approval RPC rejects the request", async () => {
    service.rpc.mockResolvedValueOnce({ data: false, error: null });
    const response = await approveRecovery(post({ householdId, requestId }));
    expect(response.status).toBe(409);
  });
});
