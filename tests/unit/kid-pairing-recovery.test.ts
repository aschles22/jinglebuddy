import { describe, expect, it } from "vitest";
import { retryKidPairingAction } from "@/lib/kid-pairing-recovery";

describe("kid pairing recovery", () => {
  it("retries the failed request even if an older pairing is still on screen", () => {
    expect(retryKidPairingAction("request", true)).toBe("request");
  });

  it("retries a failed claim when that was the last action", () => {
    expect(retryKidPairingAction("claim", true)).toBe("claim");
  });
});
