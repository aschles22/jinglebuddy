import { describe, expect, it, vi } from "vitest";
import { generateDeviceCredential, validateDeviceCredentialViaServiceStrict, validateKidDeviceCredentialViaServiceStrict, validateParentDeviceCredentialViaServiceStrict } from "../../lib/supabase/device-credential-registry";

const deviceId = "22222222-2222-4222-8222-222222222222";
const householdId = "11111111-1111-4111-8111-111111111111";

describe("strict Kid Mode device validation", () => {
  it("returns trusted device and household identifiers from the server verifier", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: [{ device_id: deviceId, household_id: householdId }],
      error: null,
    });
    await expect(
      validateDeviceCredentialViaServiceStrict({ rpc } as never, generateDeviceCredential()),
    ).resolves.toEqual({ deviceId, householdId });
    expect(rpc).toHaveBeenCalledWith(
      "validate_device_credential_server",
      expect.objectContaining({ p_credential_hash: expect.stringMatching(/^\\x[0-9a-f]{64}$/) }),
    );
  });

  it("returns null for a missing or structurally invalid credential", async () => {
    const rpc = vi.fn();
    await expect(validateDeviceCredentialViaServiceStrict({ rpc } as never, null)).resolves.toBeNull();
    await expect(validateDeviceCredentialViaServiceStrict({ rpc } as never, "short")).resolves.toBeNull();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("returns null when the verifier reports no matching device row", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: [], error: null });
    await expect(
      validateDeviceCredentialViaServiceStrict({ rpc } as never, generateDeviceCredential()),
    ).resolves.toBeNull();
  });

  it("throws on verifier errors rather than misreporting infrastructure failure as bad credentials", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: { message: "database unavailable" } });
    await expect(
      validateDeviceCredentialViaServiceStrict({ rpc } as never, generateDeviceCredential()),
    ).rejects.toThrow("Device credential verification failed.");
  });

  it("throws on malformed verifier responses", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: [{ device_id: deviceId }], error: null });
    await expect(
      validateDeviceCredentialViaServiceStrict({ rpc } as never, generateDeviceCredential()),
    ).rejects.toThrow("invalid response");
  });
});

describe("strict Kid Mode-only device validation", () => {
  it("uses the Kid Mode verifier and returns trusted identifiers", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: [{ device_id: deviceId, household_id: householdId }],
      error: null,
    });
    await expect(
      validateKidDeviceCredentialViaServiceStrict({ rpc } as never, generateDeviceCredential()),
    ).resolves.toEqual({ deviceId, householdId });
    expect(rpc).toHaveBeenCalledWith(
      "validate_kid_device_credential_server",
      expect.objectContaining({ p_credential_hash: expect.stringMatching(/^\\x[0-9a-f]{64}$/) }),
    );
  });

  it("returns null when the Kid Mode verifier rejects a parent-mode or unknown credential", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: [], error: null });
    await expect(
      validateKidDeviceCredentialViaServiceStrict({ rpc } as never, generateDeviceCredential()),
    ).resolves.toBeNull();
  });

  it("throws on Kid Mode verifier errors rather than treating them as bad credentials", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: { message: "database unavailable" } });
    await expect(
      validateKidDeviceCredentialViaServiceStrict({ rpc } as never, generateDeviceCredential()),
    ).rejects.toThrow("Kid Mode device credential verification failed.");
  });
});

describe("strict parent-mode device validation", () => {
  it("uses the parent-only server verifier and returns trusted identifiers", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: [{ device_id: deviceId, household_id: householdId }],
      error: null,
    });
    await expect(
      validateParentDeviceCredentialViaServiceStrict({ rpc } as never, generateDeviceCredential()),
    ).resolves.toEqual({ deviceId, householdId });
    expect(rpc).toHaveBeenCalledWith(
      "validate_parent_device_credential_server",
      expect.objectContaining({ p_credential_hash: expect.stringMatching(/^\\x[0-9a-f]{64}$/) }),
    );
  });

  it("fails closed for invalid credentials and verifier errors", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: [], error: null });
    await expect(validateParentDeviceCredentialViaServiceStrict({ rpc } as never, null)).resolves.toBeNull();
    await expect(
      validateParentDeviceCredentialViaServiceStrict({ rpc } as never, generateDeviceCredential()),
    ).resolves.toBeNull();
    const failed = vi.fn().mockResolvedValue({ data: null, error: new Error("database down") });
    await expect(
      validateParentDeviceCredentialViaServiceStrict({ rpc: failed } as never, generateDeviceCredential()),
    ).rejects.toThrow("Parent device credential verification failed.");
  });
});
