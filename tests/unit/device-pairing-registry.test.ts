import { describe, expect, it, vi } from "vitest";
import {
  approveDevicePairingRequest,
  claimDevicePairingRequest,
  createDevicePairingRequest,
  generatePairingToken,
  hashPairingToken,
  listHouseholdDevices,
} from "@/lib/supabase/device-pairing-registry";

function mockRpc(impl: (name: string, args: Record<string, unknown>) => unknown) {
  return {
    rpc: vi.fn(async (name: string, args: Record<string, unknown>) => {
      try {
        const data = await impl(name, args);
        return { data, error: null };
      } catch (error) {
        return { data: null, error };
      }
    }),
  };
}

describe("device-pairing-registry", () => {
  it("generates high-entropy pairing tokens and stable hashes", () => {
    const a = generatePairingToken();
    const b = generatePairingToken();
    expect(a).not.toEqual(b);
    expect(a.length).toBeGreaterThanOrEqual(32);
    expect(hashPairingToken(a).length).toBe(32);
    expect(hashPairingToken(a).equals(hashPairingToken(a))).toBe(true);
  });

  it("createDevicePairingRequest returns request id and raw token", async () => {
    const client = mockRpc((name) => {
      expect(name).toBe("create_device_pairing_request");
      return [{ request_id: "req-1", expires_at: "2030-01-01T00:00:00.000Z" }];
    });
    const created = await createDevicePairingRequest(client, "kid", {
      displayName: "Tablet",
    });
    expect(created?.requestId).toBe("req-1");
    expect(created?.rawToken.length).toBeGreaterThanOrEqual(32);
    expect(created?.expiresAt).toContain("2030");
  });

  it("createDevicePairingRequest rejects invalid mode", async () => {
    const client = mockRpc(() => {
      throw new Error("should not call");
    });
    // @ts-expect-error intentional invalid mode
    expect(await createDevicePairingRequest(client, "admin")).toBeNull();
  });

  it("approveDevicePairingRequest requires session material", async () => {
    const client = mockRpc(() => true);
    expect(
      await approveDevicePairingRequest(client, "u", "short", "h", "r", "token-long-enough"),
    ).toBe(false);
  });

  it("claimDevicePairingRequest maps issued device fields", async () => {
    const client = mockRpc((name) => {
      expect(name).toBe("claim_device_pairing_request");
      return [
        {
          device_id: "dev-1",
          household_id: "hh-1",
          intended_mode: "parent",
        },
      ];
    });
    const claimed = await claimDevicePairingRequest(client, "token-long-enough-value");
    expect(claimed).toEqual({
      deviceId: "dev-1",
      householdId: "hh-1",
      intendedMode: "parent",
      rawCredential: expect.any(String),
    });
    expect(claimed?.rawCredential.length).toBeGreaterThanOrEqual(32);
  });

  it("listHouseholdDevices returns empty array for empty RPC payload", async () => {
    const client = mockRpc(() => []);
    const rows = await listHouseholdDevices(
      client,
      "user-id",
      "session-key-long-enough",
      "household-id",
    );
    expect(rows).toEqual([]);
  });
});
