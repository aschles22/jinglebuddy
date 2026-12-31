import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseKidModeSubmissionEnvelope } from "../../lib/kid-mode/request-boundary";

const missionId = "11111111-1111-4111-8111-111111111111";

function makeRequest(
  body: string,
  options: { method?: string; origin?: string; contentType?: string; contentLength?: string } = {},
) {
  return new Request("https://jinglebuddy.test/api/kid/submissions", {
    method: options.method ?? "POST",
    headers: {
      origin: options.origin ?? "https://jinglebuddy.test",
      "content-type": options.contentType ?? "application/json",
      ...(options.contentLength ? { "content-length": options.contentLength } : {}),
    },
    body,
  });
}

describe("parseKidModeSubmissionEnvelope", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://jinglebuddy.test");
    vi.stubEnv("NODE_ENV", "test");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("accepts only a mission selector and normalizes its UUID", async () => {
    const result = await parseKidModeSubmissionEnvelope(
      makeRequest(JSON.stringify({ missionId: missionId.toUpperCase() })),
    );

    expect(result).toEqual({ ok: true, missionId });
  });

  it.each([
    ["forged adult identity", { missionId, userId: "attacker" }],
    ["forged household", { missionId, householdId: "22222222-2222-4222-8222-222222222222" }],
    ["forged child", { missionId, childId: "33333333-3333-4333-8333-333333333333" }],
    ["forged device", { missionId, deviceId: "trusted-device" }],
    ["forged role and mode", { missionId, role: "parent", mode: "parent" }],
    ["forged points and status", { missionId, points: 9999, status: "approved" }],
    ["unknown extension field", { missionId, extra: true }],
  ])("rejects %s instead of trusting client claims", async (_label, body) => {
    const result = await parseKidModeSubmissionEnvelope(makeRequest(JSON.stringify(body)));
    expect(result).toMatchObject({ ok: false, status: 400 });
  });

  it("rejects missing, malformed, and non-object bodies", async () => {
    for (const body of ["{}", '{"missionId":"not-a-uuid"}', "[]", "null", "{"]) {
      const result = await parseKidModeSubmissionEnvelope(makeRequest(body));
      expect(result).toMatchObject({ ok: false, status: 400 });
    }
  });

  it("rejects cross-origin requests", async () => {
    const result = await parseKidModeSubmissionEnvelope(
      makeRequest(JSON.stringify({ missionId }), { origin: "https://attacker.test" }),
    );
    expect(result).toMatchObject({ ok: false, status: 403 });
  });

  it("rejects a missing Origin", async () => {
    const request = new Request("https://jinglebuddy.test/api/kid/submissions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ missionId }),
    });
    const result = await parseKidModeSubmissionEnvelope(request);
    expect(result).toMatchObject({ ok: false, status: 403 });
  });

  it("rejects missing or non-JSON content types", async () => {
    const missing = await parseKidModeSubmissionEnvelope(
      makeRequest(JSON.stringify({ missionId }), { contentType: "" }),
    );
    const text = await parseKidModeSubmissionEnvelope(
      makeRequest(JSON.stringify({ missionId }), { contentType: "text/plain" }),
    );
    expect(missing).toMatchObject({ ok: false, status: 415 });
    expect(text).toMatchObject({ ok: false, status: 415 });
  });

  it("rejects oversized declared and actual request bodies", async () => {
    const declared = await parseKidModeSubmissionEnvelope(
      makeRequest(JSON.stringify({ missionId }), { contentLength: "4097" }),
    );
    const actual = await parseKidModeSubmissionEnvelope(
      makeRequest(JSON.stringify({ missionId, padding: "x".repeat(5000) })),
    );
    expect(declared).toMatchObject({ ok: false, status: 413 });
    expect(actual).toMatchObject({ ok: false, status: 413 });
  });

  it("rejects non-POST methods", async () => {
    const request = new Request("https://jinglebuddy.test/api/kid/submissions", {
      method: "GET",
      headers: { origin: "https://jinglebuddy.test" },
    });
    const result = await parseKidModeSubmissionEnvelope(request);
    expect(result).toMatchObject({ ok: false, status: 400 });
  });
});
