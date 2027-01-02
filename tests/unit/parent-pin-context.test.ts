import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  readAdultSessionKeyFromCookies: vi.fn(),
  sessionKeyHashForRpc: vi.fn(() => "session-hash"),
  createSupabaseServerClient: vi.fn(async () => ({})),
  createSupabaseServiceRoleClient: vi.fn(),
  resolveActiveAdultHouseholdContext: vi.fn(),
  readDeviceCredentialFromCookies: vi.fn(),
  validateParentDeviceCredentialViaServiceStrict: vi.fn(),
  readParentStepUpTokenFromCookies: vi.fn(),
  hashParentStepUpToken: vi.fn(() => "token-hash"),
}));

vi.mock("@/lib/supabase/session-lifecycle", () => ({
  readAdultSessionKeyFromCookies: mocks.readAdultSessionKeyFromCookies,
  sessionKeyHashForRpc: mocks.sessionKeyHashForRpc,
}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: mocks.createSupabaseServerClient,
  createSupabaseServiceRoleClient: mocks.createSupabaseServiceRoleClient,
}));
vi.mock("@/lib/supabase/auth-session", () => ({
  resolveActiveAdultHouseholdContext: mocks.resolveActiveAdultHouseholdContext,
}));
vi.mock("@/lib/supabase/device-credentials", () => ({
  readDeviceCredentialFromCookies: mocks.readDeviceCredentialFromCookies,
}));
vi.mock("@/lib/supabase/device-credential-registry", () => ({
  validateParentDeviceCredentialViaServiceStrict: mocks.validateParentDeviceCredentialViaServiceStrict,
}));
vi.mock("@/lib/supabase/parent-pin", () => ({
  readParentStepUpTokenFromCookies: mocks.readParentStepUpTokenFromCookies,
  hashParentStepUpToken: mocks.hashParentStepUpToken,
}));

import { resolveParentPinContext, validateParentStepUpForHousehold } from "@/lib/supabase/parent-pin-context";

const householdId = "11111111-1111-4111-8111-111111111111";
const adult = {
  userId: "22222222-2222-4222-8222-222222222222",
  householdId,
  membershipId: "77777777-7777-4777-8777-777777777777",
};
const device = {
  deviceId: "33333333-3333-4333-8333-333333333333",
  householdId,
};

describe("resolveParentPinContext", () => {
  const rpc = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.readAdultSessionKeyFromCookies.mockResolvedValue("session-key");
    mocks.resolveActiveAdultHouseholdContext.mockResolvedValue(adult);
    mocks.readDeviceCredentialFromCookies.mockResolvedValue("device-credential");
    mocks.createSupabaseServiceRoleClient.mockReturnValue({ rpc });
    mocks.validateParentDeviceCredentialViaServiceStrict.mockResolvedValue(device);
    rpc.mockResolvedValue({ data: true, error: null });
  });

  it("returns the verified adult, household, and device context", async () => {
    await expect(resolveParentPinContext(householdId)).resolves.toMatchObject({
      userId: adult.userId,
      householdId,
      deviceId: device.deviceId,
    });
  });

  it("fails closed without a valid adult session", async () => {
    mocks.readAdultSessionKeyFromCookies.mockResolvedValue(null);
    await expect(resolveParentPinContext(householdId)).resolves.toBeNull();
    expect(mocks.resolveActiveAdultHouseholdContext).not.toHaveBeenCalled();
  });

  it("fails closed without household membership", async () => {
    mocks.resolveActiveAdultHouseholdContext.mockResolvedValue(null);
    await expect(resolveParentPinContext(householdId)).resolves.toBeNull();
    expect(mocks.readDeviceCredentialFromCookies).not.toHaveBeenCalled();
  });

  it("fails closed without a trusted parent device", async () => {
    mocks.readDeviceCredentialFromCookies.mockResolvedValue(null);
    await expect(resolveParentPinContext(householdId)).resolves.toBeNull();
    expect(mocks.validateParentDeviceCredentialViaServiceStrict).not.toHaveBeenCalled();
  });

  it("fails closed when the trusted device belongs to another household", async () => {
    mocks.validateParentDeviceCredentialViaServiceStrict.mockResolvedValue({
      ...device,
      householdId: "99999999-9999-4999-8999-999999999999",
    });
    await expect(resolveParentPinContext(householdId)).resolves.toBeNull();
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe("validateParentStepUpForHousehold", () => {
  const rpc = vi.fn();
  const resolved = {
    userId: adult.userId,
    householdId,
    deviceId: device.deviceId,
    sessionKeyHash: "session-hash",
    service: { rpc },
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.readParentStepUpTokenFromCookies.mockResolvedValue("t".repeat(32));
    rpc.mockResolvedValue({ data: true, error: null });
    mocks.readAdultSessionKeyFromCookies.mockResolvedValue("session-key");
    mocks.resolveActiveAdultHouseholdContext.mockResolvedValue(adult);
    mocks.readDeviceCredentialFromCookies.mockResolvedValue("device-credential");
    mocks.createSupabaseServiceRoleClient.mockReturnValue({ rpc });
    mocks.validateParentDeviceCredentialViaServiceStrict.mockResolvedValue(device);
  });

  it("reuses a matching request-scoped context without resolving again", async () => {
    await expect(validateParentStepUpForHousehold(householdId, resolved as never)).resolves.toBe(true);
    expect(mocks.readAdultSessionKeyFromCookies).not.toHaveBeenCalled();
    expect(rpc).toHaveBeenCalledWith("validate_parent_step_up", expect.objectContaining({
      p_household_id: householdId,
    }));
  });

  it("rejects a passed context whose household does not match", async () => {
    await expect(validateParentStepUpForHousehold(
      "99999999-9999-4999-8999-999999999999",
      resolved as never,
    )).resolves.toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("resolves a fresh context when none is passed", async () => {
    await expect(validateParentStepUpForHousehold(householdId)).resolves.toBe(true);
    expect(mocks.readAdultSessionKeyFromCookies).toHaveBeenCalled();
  });
});

