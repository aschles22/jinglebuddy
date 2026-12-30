import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import {
  resolveActiveAdultHouseholdContext,
  resolveAuthenticatedAdult,
} from "../../lib/supabase/auth-session";
import { generateSessionKey } from "../../lib/supabase/session-registry";

function clientWithGetUser(getUser: ReturnType<typeof vi.fn>) {
  return { auth: { getUser } } as unknown as Pick<SupabaseClient, "auth">;
}

describe("resolveAuthenticatedAdult", () => {
  it("returns null when there is no authenticated user", async () => {
    const getUser = vi.fn().mockResolvedValue({ data: { user: null }, error: null });
    await expect(resolveAuthenticatedAdult(clientWithGetUser(getUser))).resolves.toBeNull();
  });

  it("fails closed when Supabase rejects the session", async () => {
    const getUser = vi.fn().mockResolvedValue({
      data: { user: null },
      error: new Error("Session revoked"),
    });
    await expect(resolveAuthenticatedAdult(clientWithGetUser(getUser))).resolves.toBeNull();
  });

  it("returns only the user confirmed by getUser()", async () => {
    const user = { id: "synthetic-adult-user" } as User;
    const getUser = vi.fn().mockResolvedValue({ data: { user }, error: null });
    await expect(resolveAuthenticatedAdult(clientWithGetUser(getUser))).resolves.toBe(user);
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
    sessionValid?: boolean;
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
    const rpc = vi.fn().mockImplementation(async (name: string) => {
      if (name === "validate_adult_session") {
        return { data: options.sessionValid !== false, error: null };
      }
      return { data: null, error: new Error("unexpected") };
    });
    return {
      client: { auth: { getUser }, from, rpc } as unknown as Pick<
        SupabaseClient,
        "auth" | "from" | "rpc"
      >,
      getUser,
      from,
      rpc,
    };
  }

  const membershipOnly = { requireApplicationSession: false as const };

  it("returns matching membership when session registry is skipped for isolation", async () => {
    const mocks = makeClient({
      membership: { id: membershipId, household_id: householdId, user_id: user.id },
    });
    await expect(
      resolveActiveAdultHouseholdContext(mocks.client, householdId.toUpperCase(), membershipOnly),
    ).resolves.toEqual({ userId: user.id, householdId, membershipId });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("fails closed without Auth user before membership lookup", async () => {
    const mocks = makeClient({ user: null });
    await expect(
      resolveActiveAdultHouseholdContext(mocks.client, householdId, membershipOnly),
    ).resolves.toBeNull();
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("fails closed for missing or mismatched membership", async () => {
    const none = makeClient({ membership: null });
    await expect(
      resolveActiveAdultHouseholdContext(none.client, householdId, membershipOnly),
    ).resolves.toBeNull();

    const wrong = makeClient({
      membership: { id: membershipId, household_id: householdId, user_id: "attacker" },
    });
    await expect(
      resolveActiveAdultHouseholdContext(wrong.client, householdId, membershipOnly),
    ).resolves.toBeNull();
  });

  it("rejects malformed household selectors before Auth calls", async () => {
    const mocks = makeClient();
    await expect(
      resolveActiveAdultHouseholdContext(mocks.client, "../bad", membershipOnly),
    ).resolves.toBeNull();
    expect(mocks.getUser).not.toHaveBeenCalled();
  });

  it("requires a valid application session by default", async () => {
    const mocks = makeClient({
      sessionValid: true,
      membership: { id: membershipId, household_id: householdId, user_id: user.id },
    });
    await expect(
      resolveActiveAdultHouseholdContext(mocks.client, householdId, {
        sessionKey: generateSessionKey(),
      }),
    ).resolves.toEqual({ userId: user.id, householdId, membershipId });
    expect(mocks.rpc).toHaveBeenCalled();
  });

  it("fails closed when application session is expired or revoked", async () => {
    const mocks = makeClient({ sessionValid: false });
    await expect(
      resolveActiveAdultHouseholdContext(mocks.client, householdId, {
        sessionKey: generateSessionKey(),
      }),
    ).resolves.toBeNull();
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("fails closed when session key is missing", async () => {
    const mocks = makeClient({ sessionValid: true });
    await expect(
      resolveActiveAdultHouseholdContext(mocks.client, householdId, { sessionKey: null }),
    ).resolves.toBeNull();
    expect(mocks.from).not.toHaveBeenCalled();
  });
});
