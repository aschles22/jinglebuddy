import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import {
  ABSOLUTE_LIFETIME_MS,
  validateAdultSession,
} from "./session-registry";

/**
 * Server-only adult session cookie binding (Issue #75 Slice 4).
 *
 * Registry logic lives in session-registry.ts (unit-testable, no server-only).
 * This module must not be imported from client components. Route handlers and
 * other server modules may import it. Unit tests should import session-registry
 * (or mock this module) rather than loading it under Vitest.
 */

export {
  ACCESS_TOKEN_TARGET_SECONDS,
  ABSOLUTE_LIFETIME_MS,
  INACTIVITY_WINDOW_MS,
  generateSessionKey,
  hashSessionKey,
  registerAdultSession,
  revokeAdultSession,
  revokeAllAdultSessions,
  validateAdultSession,
} from "./session-registry";

export const ADULT_SESSION_COOKIE = "jb_as";

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: Math.floor(ABSOLUTE_LIFETIME_MS / 1000),
};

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
