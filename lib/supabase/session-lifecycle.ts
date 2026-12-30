import "server-only";

import { createHash, randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

/**
 * Server-enforced adult session lifecycle (Issue #75 Slice 4).
 *
 * Targets (application-enforced on the server; not inferred from client timers
 * or cookie max-age alone):
 * - Access-token lifetime target: 1 hour (Supabase JWT setting; Free plan default)
 * - Inactivity timeout: 12 hours (private.adult_sessions.last_activity_at)
 * - Absolute session lifetime: 7 days (private.adult_sessions.absolute_expires_at)
 *
 * The opaque application session key is stored only as a SHA-256 hash in
 * private.adult_sessions. The raw key is delivered in an HttpOnly cookie and
 * is never exposed to browser JavaScript.
 *
 * Supabase Free plan does not provide native inactivity/absolute Auth timeouts
 * (Pro-plan features). See Issues #113 and #114.
 */

export const ADULT_SESSION_COOKIE = "jb_as";
export const ACCESS_TOKEN_TARGET_SECONDS = 60 * 60;
export const INACTIVITY_WINDOW_MS = 12 * 60 * 60 * 1000;
export const ABSOLUTE_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: Math.floor(ABSOLUTE_LIFETIME_MS / 1000),
};

export function hashSessionKey(rawKey: string): Buffer {
  return createHash("sha256").update(rawKey, "utf8").digest();
}

export function generateSessionKey(): string {
  return randomBytes(32).toString("base64url");
}

function sessionKeyHashParam(rawKey: string): string {
  return `\\x${hashSessionKey(rawKey).toString("hex")}`;
}

type RpcClient = Pick<SupabaseClient, "rpc">;

export async function registerAdultSession(
  supabase: RpcClient,
): Promise<string | null> {
  const rawKey = generateSessionKey();
  const { data, error } = await supabase.rpc("register_adult_session", {
    p_session_key_hash: sessionKeyHashParam(rawKey),
  });

  if (error || !data) {
    return null;
  }
  return rawKey;
}

export async function validateAdultSession(
  supabase: RpcClient,
  rawKey: string | undefined | null,
  options: { touch?: boolean } = {},
): Promise<boolean> {
  if (!rawKey || typeof rawKey !== "string" || rawKey.length < 16) {
    return false;
  }

  const touch = options.touch !== false;
  try {
    const { data, error } = await supabase.rpc("validate_adult_session", {
      p_session_key_hash: sessionKeyHashParam(rawKey),
      p_touch: touch,
    });
    if (error || data !== true) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function revokeAllAdultSessions(
  supabase: RpcClient,
): Promise<number | null> {
  try {
    const { data, error } = await supabase.rpc(
      "revoke_all_adult_sessions_for_caller",
    );
    if (error || typeof data !== "number") {
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

export async function revokeAdultSession(
  supabase: RpcClient,
  rawKey: string | undefined | null,
): Promise<boolean> {
  if (!rawKey) return false;
  try {
    const { data, error } = await supabase.rpc("revoke_adult_session", {
      p_session_key_hash: sessionKeyHashParam(rawKey),
    });
    if (error) return false;
    return data === true;
  } catch {
    return false;
  }
}

export async function readAdultSessionKeyFromCookies(): Promise<string | null> {
  try {
    const store = await cookies();
    const value = store.get(ADULT_SESSION_COOKIE)?.value;
    return value && value.length > 0 ? value : null;
  } catch {
    return null;
  }
}

export async function writeAdultSessionCookie(rawKey: string): Promise<void> {
  const store = await cookies();
  store.set(ADULT_SESSION_COOKIE, rawKey, COOKIE_OPTIONS);
}

export async function clearAdultSessionCookie(): Promise<void> {
  try {
    const store = await cookies();
    store.set(ADULT_SESSION_COOKIE, "", {
      ...COOKIE_OPTIONS,
      maxAge: 0,
    });
  } catch {
    // Read-only render contexts cannot mutate cookies.
  }
}

export async function resolveAuthenticatedAdultWithSession(
  supabase: Pick<SupabaseClient, "auth" | "rpc">,
): Promise<{ userId: string } | null> {
  try {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return null;

    const rawKey = await readAdultSessionKeyFromCookies();
    const valid = await validateAdultSession(supabase, rawKey, { touch: true });
    if (!valid) return null;

    return { userId: data.user.id };
  } catch {
    return null;
  }
}
