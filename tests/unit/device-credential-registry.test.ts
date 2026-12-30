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

describe("device credential material", () => {
  it("generates opaque tokens and 32-byte hashes", () => {
    const a = generateDeviceCredential();
    const b = generateDeviceCredential();
    expect(a).not.toEqual(b);
    expect(hashDeviceCredential(a).length).toBe(32);
    expect(hashDeviceCredential(a)).not.toEqual(hashDeviceCredential(b));
  });
});

describe("validateDeviceCredential", () => {
  const deviceId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const householdId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

  it("rejects missing or short credentials without calling the database", async () => {
    const rpc = vi.fn();
    await expect(
      validateDeviceCredential({ rpc } as unknown as Pick<SupabaseClient, "rpc">, null),
    ).resolves.toBeNull();
    await expect(
      validateDeviceCredential({ rpc } as unknown as Pick<SupabaseClient, "rpc">, "x"),
    ).resolves.toBeNull();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("returns device and household IDs for a valid credential", async () => {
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

  it.each([
    ["missing credential", [], null],
    ["invalid credential", null, null],
    ["database failure", null, new Error("db")],
  ] as const)("fails closed for %s", async (_label, data, error) => {
    const rpc = vi.fn().mockResolvedValue({ data, error });
    await expect(
      validateDeviceCredential(
        { rpc } as unknown as Pick<SupabaseClient, "rpc">,
        generateDeviceCredential(),
      ),
    ).resolves.toBeNull();
  });

  it("rejects malformed registry responses (forged shape)", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: [{ device_id: 123, household_id: { forged: true } }],
      error: null,
    });
    await expect(
      validateDeviceCredential(
        { rpc } as unknown as Pick<SupabaseClient, "rpc">,
        generateDeviceCredential(),
      ),
    ).resolves.toBeNull();
  });
});

describe("validateDeviceCredentialViaService (Kid Mode path)", () => {
  const deviceId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const householdId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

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

  it("fails closed for missing credentials without RPC", async () => {
    const rpc = vi.fn();
    await expect(
      validateDeviceCredentialViaService(
        { rpc } as unknown as Pick<SupabaseClient, "rpc">,
        null,
      ),
    ).resolves.toBeNull();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("fails closed on RPC error", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: new Error("denied") });
    await expect(
      validateDeviceCredentialViaService(
        { rpc } as unknown as Pick<SupabaseClient, "rpc">,
        generateDeviceCredential(),
      ),
    ).resolves.toBeNull();
  });
});

describe("revokeHouseholdDevice", () => {
  const sessionKey = "sess_" + "a".repeat(40);

  it("returns true only on successful revocation with session key", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: true, error: null });
    await expect(
      revokeHouseholdDevice(
        { rpc } as unknown as Pick<SupabaseClient, "rpc">,
        "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        sessionKey,
      ),
    ).resolves.toBe(true);
    expect(rpc).toHaveBeenCalledWith(
      "revoke_household_device",
      expect.objectContaining({
        p_device_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        p_session_key_hash: expect.stringMatching(/^\\x[0-9a-f]{64}$/),
      }),
    );
  });

  it("fails closed for empty ids or missing session", async () => {
    const rpc = vi.fn();
    await expect(
      revokeHouseholdDevice({ rpc } as unknown as Pick<SupabaseClient, "rpc">, "", sessionKey),
    ).resolves.toBe(false);
    await expect(
      revokeHouseholdDevice(
        { rpc } as unknown as Pick<SupabaseClient, "rpc">,
        "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        "",
      ),
    ).resolves.toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe("issueHouseholdDevice", () => {
  const householdId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  const deviceId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
  const sessionKey = "sess_" + "b".repeat(40);

  it("returns device id and raw credential on success", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: deviceId, error: null });
    const result = await issueHouseholdDevice(
      { rpc } as unknown as Pick<SupabaseClient, "rpc">,
      householdId,
      sessionKey,
    );
    expect(result).not.toBeNull();
    expect(result!.deviceId).toBe(deviceId);
    expect(result!.rawCredential.length).toBeGreaterThanOrEqual(32);
    expect(rpc).toHaveBeenCalledWith(
      "issue_household_device",
      expect.objectContaining({
        p_household_id: householdId,
        p_credential_hash: expect.stringMatching(/^\\x[0-9a-f]{64}$/),
        p_session_key_hash: expect.stringMatching(/^\\x[0-9a-f]{64}$/),
      }),
    );
  });

  it("fails closed for missing household id or session key", async () => {
    const rpc = vi.fn();
    await expect(
      issueHouseholdDevice({ rpc } as unknown as Pick<SupabaseClient, "rpc">, "", sessionKey),
    ).resolves.toBeNull();
    await expect(
      issueHouseholdDevice({ rpc } as unknown as Pick<SupabaseClient, "rpc">, householdId, ""),
    ).resolves.toBeNull();
    expect(rpc).not.toHaveBeenCalled();
  });

  it.each([
    ["rpc error", null, new Error("denied")],
    ["null data", null, null],
    ["non-string data", 42, null],
  ] as const)("fails closed for %s", async (_label, data, error) => {
    const rpc = vi.fn().mockResolvedValue({ data, error });
    await expect(
      issueHouseholdDevice(
        { rpc } as unknown as Pick<SupabaseClient, "rpc">,
        householdId,
        sessionKey,
      ),
    ).resolves.toBeNull();
  });
});

describe("revokeAllHouseholdDevicesForCaller", () => {
  const sessionKey = "sess_" + "c".repeat(40);

  it("returns revoked count on success", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: 3, error: null });
    await expect(
      revokeAllHouseholdDevicesForCaller(
        { rpc } as unknown as Pick<SupabaseClient, "rpc">,
        sessionKey,
      ),
    ).resolves.toBe(3);
    expect(rpc).toHaveBeenCalledWith(
      "revoke_all_household_devices_for_caller",
      expect.objectContaining({
        p_session_key_hash: expect.stringMatching(/^\\x[0-9a-f]{64}$/),
      }),
    );
  });

  it("fails closed for missing session key", async () => {
    const rpc = vi.fn();
    await expect(
      revokeAllHouseholdDevicesForCaller(
        { rpc } as unknown as Pick<SupabaseClient, "rpc">,
        "",
      ),
    ).resolves.toBeNull();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("fails closed on RPC error", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: new Error("x") });
    await expect(
      revokeAllHouseholdDevicesForCaller(
        { rpc } as unknown as Pick<SupabaseClient, "rpc">,
        sessionKey,
      ),
    ).resolves.toBeNull();
  });
});

describe("authorization boundary", () => {
  it("documents that device credentials cannot authorize adult operations", () => {
    expect(deviceCredentialCannotAuthorizeAdult()).toBe(true);
  });
});
