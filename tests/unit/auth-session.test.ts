import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { resolveAuthenticatedAdult } from "../../lib/supabase/auth-session";

function clientWithGetUser(getUser: ReturnType<typeof vi.fn>) {
  return { auth: { getUser } } as unknown as Pick<SupabaseClient, "auth">;
}

describe("resolveAuthenticatedAdult", () => {
  it("returns null when there is no authenticated user", async () => {
    const getUser = vi.fn().mockResolvedValue({
      data: { user: null },
      error: null,
    });

    await expect(resolveAuthenticatedAdult(clientWithGetUser(getUser))).resolves.toBeNull();
    expect(getUser).toHaveBeenCalledOnce();
  });

  it.each(["expired", "revoked", "invalid"] as const)(
    "fails closed when Supabase rejects an %s session",
    async (reason) => {
      const getUser = vi.fn().mockResolvedValue({
        data: { user: null },
        error: new Error(`Session ${reason}`),
      });

      await expect(resolveAuthenticatedAdult(clientWithGetUser(getUser))).resolves.toBeNull();
      expect(getUser).toHaveBeenCalledOnce();
    },
  );

  it("returns only the user confirmed by getUser()", async () => {
    const user = { id: "synthetic-adult-user" } as User;
    const getUser = vi.fn().mockResolvedValue({
      data: { user },
      error: null,
    });

    await expect(resolveAuthenticatedAdult(clientWithGetUser(getUser))).resolves.toBe(user);
    expect(getUser).toHaveBeenCalledOnce();
  });
});
