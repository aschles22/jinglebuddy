import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/parent-pin-context", () => ({
  resolveParentPinContext: vi.fn(),
}));

import { parseBoundedJsonObject } from "@/lib/supabase/parent-api";

function requestWithBody(body: string) {
  return new Request("https://jinglebuddy.test/api/parent/missions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
  });
}

describe("parseBoundedJsonObject", () => {
  it("accepts a JSON object", async () => {
    await expect(parseBoundedJsonObject(requestWithBody(JSON.stringify({ title: "Hang stockings" })))).resolves.toEqual({
      ok: true,
      body: { title: "Hang stockings" },
    });
  });

  it("rejects arrays and null", async () => {
    const arrayResult = await parseBoundedJsonObject(requestWithBody("[]"));
    const nullResult = await parseBoundedJsonObject(requestWithBody("null"));
    expect(arrayResult.ok).toBe(false);
    expect(nullResult.ok).toBe(false);
    if (!arrayResult.ok) expect(arrayResult.response.status).toBe(400);
    if (!nullResult.ok) expect(nullResult.response.status).toBe(400);
  });

  it("rejects an oversized body", async () => {
    const result = await parseBoundedJsonObject(requestWithBody(`{"note":"${"a".repeat(5000)}"}`));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.response.status).toBe(413);
  });
});
