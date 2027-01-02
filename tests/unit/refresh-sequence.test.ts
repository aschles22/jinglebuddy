import { describe, expect, it } from "vitest";
import { createRefreshSequence } from "@/lib/client/refresh-sequence";

describe("createRefreshSequence", () => {
  it("ignores a superseded response after a newer refresh starts", async () => {
    const sequence = createRefreshSequence();
    const applied: string[] = [];

    async function refresh(label: string, delayMs: number) {
      const requestId = sequence.next();
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      if (!sequence.isCurrent(requestId)) return;
      applied.push(label);
    }

    const first = refresh("stale", 30);
    const second = refresh("fresh", 5);
    await Promise.all([first, second]);
    expect(applied).toEqual(["fresh"]);
  });
});
