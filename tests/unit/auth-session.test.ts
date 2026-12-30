import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { resolveActiveAdultHouseholdContext, resolveAuthenticatedAdult } from "../../lib/supabase/auth-session";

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


describe("resolveActiveAdultHouseholdContext", () => {
  const householdId = "11111111-1111-4111-8111-111111111111";
  const membershipId = "22222222-2222-4222-8222-222222222222";
  const user = { id: "verified-adult-user" } as User;

  function makeClient(options: {
    user?: User | null;
    authError?: Error | null;
    membership?: { id: string; household_id: string; user_id: string } | null;
    membershipError?: Error | null;
  } = {}) {
    const maybeSingle = vi.fn().mockResolvedValue({
      data: options.membership ?? null,
      error: options.membershipError ?? null,
    });
    const eqStatus = vi.fn().mockReturnValue({ maybeSingle });
    const eqUser = vi.fn().mockReturnValue({ eq: eqStatus });
    const eqHousehold = vi.fn().mockReturnValue({ eq: eqUser });
    const select = vi.fn().mockReturnValue({ eq: eqHousehold });
    const from = vi.fn().mockReturnValue({ select });
    const getUser = vi.fn().mockResolvedValue({
      data: { user: options.user === undefined ? user : options.user },
      error: options.authError ?? null,
    });

    return {
      client: { auth: { getUser }, from } as unknown as Pick<SupabaseClient, "auth" | "from">,
      getUser,
      from,
      select,
      eqHousehold,
      eqUser,
      eqStatus,
      maybeSingle,
    };
  }

  it("returns only a membership matching the server-verified adult and requested household", async () => {
    const mocks = makeClient({
      membership: { id: membershipId, household_id: householdId, user_id: user.id },
    });

    await expect(
      resolveActiveAdultHouseholdContext(mocks.client, householdId.toUpperCase()),
    ).resolves.toEqual({
      userId: user.id,
      householdId,
      membershipId,
    });

    expect(mocks.getUser).toHaveBeenCalledOnce();
    expect(mocks.from).toHaveBeenCalledWith("household_members");
    expect(mocks.select).toHaveBeenCalledWith("id, household_id, user_id");
    expect(mocks.eqHousehold).toHaveBeenCalledWith("household_id", householdId);
    expect(mocks.eqUser).toHaveBeenCalledWith("user_id", user.id);
    expect(mocks.eqStatus).toHaveBeenCalledWith("status", "active");
    expect(mocks.maybeSingle).toHaveBeenCalledOnce();
  });

  it("does not query membership when the adult session is missing or rejected", async () => {
    const missing = makeClient({ user: null });
    await expect(resolveActiveAdultHouseholdContext(missing.client, householdId)).resolves.toBeNull();
    expect(missing.from).not.toHaveBeenCalled();

    const rejected = makeClient({ authError: new Error("revoked session") });
    await expect(resolveActiveAdultHouseholdContext(rejected.client, householdId)).resolves.toBeNull();
    expect(rejected.from).not.toHaveBeenCalled();
  });

  it.each([
    ["no active membership", null, null],
    ["membership query failure", null, new Error("database unavailable")],
  ] as const)("fails closed for %s", async (_reason, membership, membershipError) => {
    const mocks = makeClient({ membership, membershipError });
    await expect(resolveActiveAdultHouseholdContext(mocks.client, householdId)).resolves.toBeNull();
  });

  it("rejects a membership row that does not match the verified adult or requested household", async () => {
    const wrongAdult = makeClient({
      membership: { id: membershipId, household_id: householdId, user_id: "attacker-controlled-user" },
    });
    await expect(resolveActiveAdultHouseholdContext(wrongAdult.client, householdId)).resolves.toBeNull();

    const wrongHousehold = makeClient({
      membership: {
        id: membershipId,
        household_id: "33333333-3333-4333-8333-333333333333",
        user_id: user.id,
      },
    });
    await expect(resolveActiveAdultHouseholdContext(wrongHousehold.client, householdId)).resolves.toBeNull();
  });

  it("rejects malformed household selectors before making Auth or database calls", async () => {
    const mocks = makeClient();
    await expect(resolveActiveAdultHouseholdContext(mocks.client, "../another-household")).resolves.toBeNull();
    expect(mocks.getUser).not.toHaveBeenCalled();
    expect(mocks.from).not.toHaveBeenCalled();
  });
});
