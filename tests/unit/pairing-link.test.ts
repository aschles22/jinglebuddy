import { describe, expect, it } from "vitest";
import {
  buildPairingApprovalUrl,
  pairingConfirmationCode,
  parsePairingApprovalInput,
} from "../../lib/pairing-link";

const requestId = "22222222-2222-4222-8222-222222222222";
const token = "a".repeat(43);

describe("pairing approval links", () => {
  it("encodes a versioned HTTPS fragment and never puts the token in the query", () => {
    const url = buildPairingApprovalUrl("https://jinglebuddy.test", {
      mode: "kid",
      requestId,
      token,
    });
    expect(url.startsWith("https://jinglebuddy.test/parent/pair#")).toBe(true);
    expect(url).not.toContain("?");
    expect(parsePairingApprovalInput(url)).toEqual({
      version: 1,
      mode: "kid",
      requestId,
      token,
    });
  });

  it("rejects malformed, query-token, and wrong-version payloads", () => {
    expect(parsePairingApprovalInput("https://jinglebuddy.test/parent/pair?t=secret")).toBeNull();
    expect(parsePairingApprovalInput(`#v=2&m=kid&r=${requestId}&t=${token}`)).toBeNull();
    expect(parsePairingApprovalInput(`#v=1&m=admin&r=${requestId}&t=${token}`)).toBeNull();
  });

  it("derives a display-only confirmation code from the request id", () => {
    expect(pairingConfirmationCode(requestId)).toBe("222-222");
  });
});
