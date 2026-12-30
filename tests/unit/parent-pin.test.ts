import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  generateParentStepUpToken,
  hashParentPin,
  hashParentStepUpToken,
  verifyParentPin,
} from "../../lib/supabase/parent-pin";
import { parseParentPinEnvelope } from "../../lib/supabase/parent-pin-request";

function request(body: unknown, contentType = "application/json") {
  return new Request("https://jinglebuddy.test/api/parent/pin/verify", {
    method: "POST",
    headers: { "content-type": contentType },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("parent PIN verifier", () => {
  it("stores a salted scrypt verifier and verifies only the correct PIN", async () => {
    const encoded = await hashParentPin("123456");
    expect(encoded).toMatch(/^scrypt\$1\$16384\$8\$1\$/);
    expect(await verifyParentPin("123456", encoded)).toBe(true);
    expect(await verifyParentPin("654321", encoded)).toBe(false);
    expect(encoded).not.toContain("123456");
  });

  it("rejects unsupported verifier parameters and malformed PINs", async () => {
    expect(await verifyParentPin("12345", "not-a-hash")).toBe(false);
    expect(await verifyParentPin("123456", "scrypt$1$32768$8$1$bad$bad")).toBe(false);
    await expect(hashParentPin("12345")).rejects.toThrow();
  });

  it("generates opaque, hash-only step-up credentials", () => {
    const token = generateParentStepUpToken();
    expect(token.length).toBeGreaterThanOrEqual(40);
    expect(hashParentStepUpToken(token)).toMatch(/^\\x[0-9a-f]{64}$/);
    expect(hashParentStepUpToken(token)).not.toContain(token);
  });
});

describe("parent PIN request boundary", () => {
  it("accepts only a household UUID and a 6–12 digit PIN", async () => {
    await expect(parseParentPinEnvelope(request({
      householdId: "11111111-1111-4111-8111-111111111111",
      pin: "123456",
    }))).resolves.toEqual({
      ok: true,
      householdId: "11111111-1111-4111-8111-111111111111",
      pin: "123456",
    });
  });

  it.each([
    [{ householdId: "bad", pin: "123456" }],
    [{ householdId: "11111111-1111-4111-8111-111111111111", pin: "12345" }],
    [{ householdId: "11111111-1111-4111-8111-111111111111", pin: "123456", userId: "forged" }],
    [null],
  ])("rejects malformed or forged envelopes", async (body) => {
    const result = await parseParentPinEnvelope(request(body));
    expect(result.ok).toBe(false);
  });

  it("rejects non-JSON bodies, JSONP MIME types, and oversized payloads", async () => {
    expect((await parseParentPinEnvelope(request("pin=123456", "text/plain"))).ok).toBe(false);
    expect((await parseParentPinEnvelope(request({ householdId: "11111111-1111-4111-8111-111111111111", pin: "123456" }, "application/jsonp"))).ok).toBe(false);
    const oversized = new Request("https://jinglebuddy.test", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ householdId: "x".repeat(2000), pin: "123456" }),
    });
    const result = await parseParentPinEnvelope(oversized);
    expect(result.ok ? 0 : result.status).toBe(413);
  });
});
