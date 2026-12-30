import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  approveDevicePairingRequest,
  claimDevicePairingRequest,
  createDevicePairingRequest,
  generatePairingToken,
  hashPairingToken,
  listHouseholdDevices,
} from "@/lib/supabase/device-pairing-registry";

type RpcPick = Pick<SupabaseClient, "rpc">;

function asRpc(rpc: ReturnType<typeof vi.fn>): RpcPick {
  return { rpc } as unknown as RpcPick;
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
    const rpc = vi.fn().mockResolvedValue({
      data: [{ request_id: "req-1", expires_at: "2030-01-01T00:00:00.000Z" }],
      error: null,
    });
    const created = await createDevicePairingRequest(asRpc(rpc), "kid", {
      displayName: "Tablet",\n      installationId: "A".repeat(43),
    });
    expect(created?.requestId).toBe("req-1");
    expect(created?.rawToken.length).toBeGreaterThanOrEqual(32);
    expect(created?.expiresAt).toContain("2030");
    expect(rpc).toHaveBeenCalledWith(
      "create_device_pairing_request",
      expect.objectContaining({ p_intended_mode: "kid", p_installation_hash: expect.any(String) }),
    );
  });

  it("createDevicePairingRequest rejects invalid mode", async () => {
    const rpc = vi.fn();
    // @ts-expect-error intentional invalid mode
    expect(await createDevicePairingRequest(asRpc(rpc), "admin")).toBeNull();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("approveDevicePairingRequest requires session material", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: true, error: null });
    expect(
      await approveDevicePairingRequest(
        asRpc(rpc),
        "u",
        "short",
        "h",
        "r",
        "token-long-enough",
      ),
    ).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("claimDevicePairingRequest maps issued device fields", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: [
        {
          device_id: "dev-1",
          household_id: "hh-1",
          intended_mode: "parent",
        },
      ],
      error: null,
    });
    const claimed = await claimDevicePairingRequest(asRpc(rpc), "token-long-enough-value");
    expect(claimed).toEqual({
      deviceId: "dev-1",
      householdId: "hh-1",
      intendedMode: "parent",
      rawCredential: expect.any(String),
    });
    expect(claimed?.rawCredential.length).toBeGreaterThanOrEqual(32);
  });

  it("listHouseholdDevices returns empty array for empty RPC payload", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: [], error: null });
    const rows = await listHouseholdDevices(
      asRpc(rpc),
      "user-id",
      "session-key-long-enough",
      "household-id",
    );
    expect(rows).toEqual([]);
  });
});
