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
    expect(hashSessionKey(a)).not.toEqual(hashSessionKey(b));
  });
});

describe("registerAdultSession", () => {
  it("returns the raw key when the registry accepts the hash", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: "session-row-id", error: null });
    const userId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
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

  it("fails closed when userId is missing", async () => {
    const rpc = vi.fn();
    await expect(
      registerAdultSession({ rpc } as unknown as Pick<SupabaseClient, "rpc">, ""),
    ).resolves.toBeNull();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("fails closed when the registry rejects the insert", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: new Error("db down") });
    await expect(
      registerAdultSession(
        { rpc } as unknown as Pick<SupabaseClient, "rpc">,
        "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      ),
    ).resolves.toBeNull();
  });
});

describe("validateAdultSession", () => {
  it("rejects missing or short credentials without calling the database", async () => {
    const rpc = vi.fn();
    const client = { rpc } as unknown as Pick<SupabaseClient, "rpc">;
    await expect(validateAdultSession(client, null)).resolves.toBe(false);
    await expect(validateAdultSession(client, undefined)).resolves.toBe(false);
    await expect(validateAdultSession(client, "short")).resolves.toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("accepts a valid session when the registry returns true", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: true, error: null });
    await expect(
      validateAdultSession(
        { rpc } as unknown as Pick<SupabaseClient, "rpc">,
        generateSessionKey(),
      ),
    ).resolves.toBe(true);
    expect(rpc).toHaveBeenCalledWith(
      "validate_adult_session",
      expect.objectContaining({ p_touch: true }),
    );
  });

  it.each([
    ["expired inactivity or absolute lifetime", false, null],
    ["revoked session", false, null],
    ["database failure", null, new Error("unavailable")],
  ] as const)("fails closed for %s", async (_label, data, error) => {
    const rpc = vi.fn().mockResolvedValue({ data, error });
    await expect(
      validateAdultSession(
        { rpc } as unknown as Pick<SupabaseClient, "rpc">,
        generateSessionKey(),
      ),
    ).resolves.toBe(false);
  });

  it("does not treat a successful refresh as bypassing registry failure", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: false, error: null });
    await expect(
      validateAdultSession(
        { rpc } as unknown as Pick<SupabaseClient, "rpc">,
        generateSessionKey(),
      ),
    ).resolves.toBe(false);
  });
});

describe("revokeAdultSession", () => {
  it("returns true on successful revoke", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: true, error: null });
    await expect(
      revokeAdultSession(
        { rpc } as unknown as Pick<SupabaseClient, "rpc">,
        generateSessionKey(),
      ),
    ).resolves.toBe(true);
  });

  it("fails closed for missing key", async () => {
    const rpc = vi.fn();
    await expect(
      revokeAdultSession({ rpc } as unknown as Pick<SupabaseClient, "rpc">, null),
    ).resolves.toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe("revokeAllAdultSessions", () => {
  it("returns the revoked count on success", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: 2, error: null });
    await expect(
      revokeAllAdultSessions({ rpc } as unknown as Pick<SupabaseClient, "rpc">),
    ).resolves.toBe(2);
  });

  it("fails closed on error", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: new Error("x") });
    await expect(
      revokeAllAdultSessions({ rpc } as unknown as Pick<SupabaseClient, "rpc">),
    ).resolves.toBeNull();
  });
});
