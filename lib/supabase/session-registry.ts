import { createHash, randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Pure adult application-session registry helpers (Issue #75 Slice 4).
 *
 * Registration and session revocation are service_role-only. Callers must
 * prove identity on the server before invoking those helpers.
 */

export const ACCESS_TOKEN_TARGET_SECONDS = 60 * 60;
export const INACTIVITY_WINDOW_MS = 12 * 60 * 60 * 1000;
export const ABSOLUTE_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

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
  serviceRoleClient: RpcClient,
  userId: string,
): Promise<string | null> {
  if (!userId || typeof userId !== "string") {
    return null;
  }

  const rawKey = generateSessionKey();
  try {
    const { data, error } = await serviceRoleClient.rpc("register_adult_session", {
      p_user_id: userId,
      p_session_key_hash: sessionKeyHashParam(rawKey),
    });

    if (error || !data) {
      return null;
    }
    return rawKey;
  } catch {
    return null;
  }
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
  serviceRoleClient: RpcClient,
  userId: string,
): Promise<number | null> {
  if (!userId || typeof userId !== "string") {
    return null;
  }

  try {
    const { data, error } = await serviceRoleClient.rpc(
      "revoke_all_adult_sessions_for_caller",
      { p_user_id: userId },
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
  serviceRoleClient: RpcClient,
  userId: string,
  rawKey: string | undefined | null,
): Promise<boolean> {
  if (!userId || !rawKey) return false;
  try {
    const { data, error } = await serviceRoleClient.rpc("revoke_adult_session", {
      p_user_id: userId,
      p_session_key_hash: sessionKeyHashParam(rawKey),
    });
    if (error) return false;
    return data === true;
  } catch {
    return false;
  }
}

export function sessionKeyHashForRpc(rawKey: string): string {
  return sessionKeyHashParam(rawKey);
}
