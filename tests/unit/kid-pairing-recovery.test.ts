import { describe, expect, it, vi } from "vitest";
import {
  canRetryKidPairingClaim,
  clearPendingKidPairing,
  retryKidPairingAction,
  shouldPresentDisconnectedDevice,
} from "@/lib/kid-pairing-recovery";

describe("kid pairing recovery", () => {
  it("retries the failed request even if an older pairing is still on screen", () => {
    expect(retryKidPairingAction("request", true)).toBe("request");
  });

  it("retries a failed claim when that was the last action", () => {
    expect(retryKidPairingAction("claim", true)).toBe("claim");
  });

  it("does not retry a claim after the pairing request has expired", () => {
    expect(canRetryKidPairingClaim("claim", true)).toBe(false);
    expect(canRetryKidPairingClaim("request", true)).toBe(true);
  });

  it("clears a leftover pairing key without writing a new secret", () => {
    const setItem = vi.fn();
    const removeItem = vi.fn();
    vi.stubGlobal("window", { sessionStorage: { setItem, removeItem } });
    clearPendingKidPairing();
    expect(removeItem).toHaveBeenCalledWith("jb_kid_pairing_pending");
    expect(setItem).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("keeps a newly created pairing visible if a delayed disconnect check arrives", () => {
    expect(shouldPresentDisconnectedDevice(true, true)).toBe(false);
    expect(shouldPresentDisconnectedDevice(true, false)).toBe(true);
  });
});
