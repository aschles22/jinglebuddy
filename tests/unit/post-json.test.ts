import { afterEach, describe, expect, it, vi } from "vitest";
import { postJson } from "@/lib/client/post-json";

describe("postJson", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns parsed JSON on success", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ ok: true }), { status: 200 })));
    await expect(postJson("/api/example", { householdId: "abc" })).resolves.toEqual({ ok: true });
  });

  it("throws the server error, status, and code", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(
      JSON.stringify({ error: "Parent PIN step-up is required.", code: "step_up_required" }),
      { status: 403 },
    )));
    await expect(postJson("/api/example", {})).rejects.toMatchObject({
      message: "Parent PIN step-up is required.",
      status: 403,
      code: "step_up_required",
    });
  });
});
