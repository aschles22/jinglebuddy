import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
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

  it("does not persist the pairing token in sessionStorage", () => {
    const source = readFileSync(path.resolve(__dirname, "../../lib/kid-pairing-recovery.ts"), "utf8");
    expect(source).not.toContain("sessionStorage.setItem");
    expect(source).not.toContain("token");
  });
});
