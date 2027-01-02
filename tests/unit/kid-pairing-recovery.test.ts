import { describe, expect, it } from "vitest";
import { canRetryKidPairingClaim, retryKidPairingAction } from "@/lib/kid-pairing-recovery";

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
});
