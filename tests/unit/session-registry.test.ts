import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  ACCESS_TOKEN_TARGET_SECONDS,
  ABSOLUTE_LIFETIME_MS,
  INACTIVITY_WINDOW_MS,
  generateSessionKey,
  hashSessionKey,
  registerAdultSession,
  validateAdultSession,
  revokeAdultSession,
  revokeAllAdultSessions,
} from "../../lib/supabase/session-registry";

describe("session lifecycle constants", () => {
  it("documents the approved lifetime targets", () => {
    expect(ACCESS_TOKEN_TARGET_SECONDS).toBe(3600);
    expect(INACTIVITY_WINDOW_MS).toBe(12 * 60 * 60 * 1000);
    expect(ABSOLUTE_LIFETIME_MS).toBe(7 * 24 * 60 * 60 * 1000);
  });
});

describe("session key material", () => {
  it("generates opaque high-entropy keys and stable 32-byte hashes", () => {
    const a = generateSessionKey();
    const b = generateSessionKey();
    expect(a).not.toEqual(b);
    expect(a.length).toBeGreaterThanOrEqual(32);
    expect(hashSessionKey(a).length).toBe(32);
    expect(hashSessionKey(a)).toEqual(hashSessionKey(a));
  });
});

describe("registerAdultSession", () => {
  const userId = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";

  it("returns a raw key on success via service-role RPC", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: true, error: null });
    const key = await registerAdultSession(
      { rpc } as unknown as Pick<SupabaseClient, "rpc">,
      userId,
    );
    expect(key).toBeTruthy();
    expect(key!.length).toBeGreaterThanOrEqual(32);
    expect(rpc).toHaveBeenCalledWith(
      "register_adult_session",
      expect.objectContaining({
        p_user_id: userId,
        p_session_key_hash: expect.stringMatching(/^\\x[0-9a-f]{64}$/),
      }),
    );
  });

  it("fails closed for missing user id", async () => {
    const rpc = vi.fn();
    await expect(
      registerAdultSession({ rpc } as unknown as Pick<SupabaseClient, "rpc">, ""),
    ).resolves.toBeNull();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("fails closed when the registration RPC throws", async () => {
    const rpc = vi.fn().mockRejectedValue(new Error("database unavailable"));
    await expect(
      registerAdultSession(
        { rpc } as unknown as Pick<SupabaseClient, "rpc">,
        userId,
      ),
    ).resolves.toBeNull();
  });
});

describe("validateAdultSession", () => {
  it("rejects missing keys without RPC", async () => {
    const rpc = vi.fn();
    await expect(
      validateAdultSession({ rpc } as unknown as Pick<SupabaseClient, "rpc">, null),
    ).resolves.toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("returns true when the registry accepts the session", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: true, error: null });
    await expect(
      validateAdultSession(
        { rpc } as unknown as Pick<SupabaseClient, "rpc">,
        generateSessionKey(),
      ),
    ).resolves.toBe(true);
  });

  it.each([
    ["false data", false, null],
    ["error", null, new Error("x")],
  ] as const)("fails closed for %s", async (_label, data, error) => {
    const rpc = vi.fn().mockResolvedValue({ data, error });
    await expect(
      validateAdultSession(
        { rpc } as unknown as Pick<SupabaseClient, "rpc">,
        generateSessionKey(),
      ),
    ).resolves.toBe(false);
  });
});

describe("revokeAdultSession", () => {
  const userId = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";

  it("returns true on successful revoke", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: true, error: null });
    await expect(
      revokeAdultSession(
        { rpc } as unknown as Pick<SupabaseClient, "rpc">,
        userId,
        generateSessionKey(),
      ),
    ).resolves.toBe(true);
    expect(rpc).toHaveBeenCalledWith(
      "revoke_adult_session",
      expect.objectContaining({
        p_user_id: userId,
        p_session_key_hash: expect.stringMatching(/^\\x[0-9a-f]{64}$/),
      }),
    );
  });

  it("fails closed for missing key", async () => {
    const rpc = vi.fn();
    await expect(
      revokeAdultSession({ rpc } as unknown as Pick<SupabaseClient, "rpc">, userId, null),
    ).resolves.toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe("revokeAllAdultSessions", () => {
  const userId = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";

  it("returns the revoked count on success", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: 2, error: null });
    await expect(
      revokeAllAdultSessions({ rpc } as unknown as Pick<SupabaseClient, "rpc">, userId),
    ).resolves.toBe(2);
    expect(rpc).toHaveBeenCalledWith(
      "revoke_all_adult_sessions_for_caller",
      { p_user_id: userId },
    );
  });

  it("fails closed on error", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: new Error("x") });
    await expect(
      revokeAllAdultSessions({ rpc } as unknown as Pick<SupabaseClient, "rpc">, userId),
    ).resolves.toBeNull();
  });

  it("fails closed for missing user id", async () => {
    const rpc = vi.fn();
    await expect(
      revokeAllAdultSessions({ rpc } as unknown as Pick<SupabaseClient, "rpc">, ""),
    ).resolves.toBeNull();
    expect(rpc).not.toHaveBeenCalled();
  });
});
