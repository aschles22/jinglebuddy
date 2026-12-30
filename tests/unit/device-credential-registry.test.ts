import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  generateDeviceCredential,
  hashDeviceCredential,
  validateDeviceCredential,
  validateDeviceCredentialViaService,
  revokeHouseholdDevice,
  issueHouseholdDevice,
  revokeAllHouseholdDevicesForCaller,
  deviceCredentialCannotAuthorizeAdult,
} from "../../lib/supabase/device-credential-registry";

const userId = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const householdId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const deviceId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const sessionKey = "sess_" + "a".repeat(40);

describe("device credential material", () => {
  it("generates opaque tokens and 32-byte hashes", () => {
    const a = generateDeviceCredential();
    const b = generateDeviceCredential();
    expect(a).not.toEqual(b);
    expect(hashDeviceCredential(a).length).toBe(32);
  });
});

describe("validateDeviceCredential", () => {
  it("rejects missing credentials without RPC", async () => {
    const rpc = vi.fn();
    await expect(
      validateDeviceCredential({ rpc } as unknown as Pick<SupabaseClient, "rpc">, null),
    ).resolves.toBeNull();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("returns device and household IDs on success", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: [{ device_id: deviceId, household_id: householdId }],
      error: null,
    });
    await expect(
      validateDeviceCredential(
        { rpc } as unknown as Pick<SupabaseClient, "rpc">,
        generateDeviceCredential(),
      ),
    ).resolves.toEqual({ deviceId, householdId });
  });
});

describe("validateDeviceCredentialViaService", () => {
  it("calls the service-role-only RPC", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: [{ device_id: deviceId, household_id: householdId }],
      error: null,
    });
    await expect(
      validateDeviceCredentialViaService(
        { rpc } as unknown as Pick<SupabaseClient, "rpc">,
        generateDeviceCredential(),
      ),
    ).resolves.toEqual({ deviceId, householdId });
    expect(rpc).toHaveBeenCalledWith(
      "validate_device_credential_server",
      expect.objectContaining({
        p_credential_hash: expect.stringMatching(/^\\x[0-9a-f]{64}$/),
      }),
    );
  });
});

describe("issueHouseholdDevice (service-role path)", () => {
  it("passes userId, householdId, and session hash", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: deviceId, error: null });
    const result = await issueHouseholdDevice(
      { rpc } as unknown as Pick<SupabaseClient, "rpc">,
      userId,
      householdId,
      sessionKey,
    );
    expect(result).not.toBeNull();
    expect(result!.deviceId).toBe(deviceId);
    expect(rpc).toHaveBeenCalledWith(
      "issue_household_device",
      expect.objectContaining({
        p_user_id: userId,
        p_household_id: householdId,
        p_session_key_hash: expect.stringMatching(/^\\x[0-9a-f]{64}$/),
      }),
    );
  });

  it("fails closed for missing user, household, or session", async () => {
    const rpc = vi.fn();
    await expect(
      issueHouseholdDevice(
        { rpc } as unknown as Pick<SupabaseClient, "rpc">,
        "",
        householdId,
        sessionKey,
      ),
    ).resolves.toBeNull();
    await expect(
      issueHouseholdDevice(
        { rpc } as unknown as Pick<SupabaseClient, "rpc">,
        userId,
        householdId,
        "",
      ),
    ).resolves.toBeNull();
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe("revokeHouseholdDevice (service-role path)", () => {
  it("passes userId, deviceId, and session hash", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: true, error: null });
    await expect(
      revokeHouseholdDevice(
        { rpc } as unknown as Pick<SupabaseClient, "rpc">,
        userId,
        deviceId,
        sessionKey,
      ),
    ).resolves.toBe(true);
    expect(rpc).toHaveBeenCalledWith(
      "revoke_household_device",
      expect.objectContaining({
        p_user_id: userId,
        p_device_id: deviceId,
        p_session_key_hash: expect.stringMatching(/^\\x[0-9a-f]{64}$/),
      }),
    );
  });

  it("fails closed for missing session", async () => {
    const rpc = vi.fn();
    await expect(
      revokeHouseholdDevice(
        { rpc } as unknown as Pick<SupabaseClient, "rpc">,
        userId,
        deviceId,
        "",
      ),
    ).resolves.toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe("revokeAllHouseholdDevicesForCaller (paired-by scope)", () => {
  it("passes userId and session hash", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: 2, error: null });
    await expect(
      revokeAllHouseholdDevicesForCaller(
        { rpc } as unknown as Pick<SupabaseClient, "rpc">,
        userId,
        sessionKey,
      ),
    ).resolves.toBe(2);
    expect(rpc).toHaveBeenCalledWith(
      "revoke_all_household_devices_for_caller",
      expect.objectContaining({
        p_user_id: userId,
        p_session_key_hash: expect.stringMatching(/^\\x[0-9a-f]{64}$/),
      }),
    );
  });

  it("fails closed for missing session key", async () => {
    const rpc = vi.fn();
    await expect(
      revokeAllHouseholdDevicesForCaller(
        { rpc } as unknown as Pick<SupabaseClient, "rpc">,
        userId,
        "",
      ),
    ).resolves.toBeNull();
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe("authorization boundary", () => {
  it("documents that device credentials cannot authorize adult operations", () => {
    expect(deviceCredentialCannotAuthorizeAdult()).toBe(true);
  });
});
