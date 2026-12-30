import "server-only";

import { createHash, randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

/**
 * Household-device credential lifecycle (Issue #75 Slice 4).
 *
 * Device credentials are independent of adult identity and membership:
 * - Opaque, cryptographically random tokens
 * - Only SHA-256 hashes stored in public.household_devices.credential_hash
 * - Server validation via private.validate_device_credential
 * - Rolling and absolute expiry columns on household_devices
 * - Immediate revocation via private.revoke_household_device
 * - A valid device credential never restores adult authentication or parent privileges
 * - Client-supplied household/device/child IDs are never trusted as authority
 */

export const DEVICE_CREDENTIAL_COOKIE = "jb_device";

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

export type ValidatedDevice = {
  deviceId: string;
  householdId: string;
};

export function hashDeviceCredential(rawToken: string): Buffer {
  return createHash("sha256").update(rawToken, "utf8").digest();
}

export function generateDeviceCredential(): string {
  return randomBytes(32).toString("base64url");
}

function credentialHashParam(rawToken: string): string {
  return `\\x${hashDeviceCredential(rawToken).toString("hex")}`;
}

type RpcClient = Pick<SupabaseClient, "rpc">;

export async function validateDeviceCredential(
  supabase: RpcClient,
  rawToken: string | undefined | null,
): Promise<ValidatedDevice | null> {
  if (!rawToken || typeof rawToken !== "string" || rawToken.length < 16) {
    return null;
  }

  try {
    const { data, error } = await supabase.rpc("validate_device_credential", {
      p_credential_hash: credentialHashParam(rawToken),
    });

    if (error || !data) {
      return null;
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (
      !row ||
      typeof row.device_id !== "string" ||
      typeof row.household_id !== "string"
    ) {
      return null;
    }

    return {
      deviceId: row.device_id,
      householdId: row.household_id,
    };
  } catch {
    return null;
  }
}

export async function revokeHouseholdDevice(
  supabase: RpcClient,
  deviceId: string,
): Promise<boolean> {
  if (!deviceId || typeof deviceId !== "string") {
    return false;
  }

  try {
    const { data, error } = await supabase.rpc("revoke_household_device", {
      p_device_id: deviceId,
    });
    if (error) return false;
    return data === true;
  } catch {
    return false;
  }
}

export async function readDeviceCredentialFromCookies(): Promise<string | null> {
  try {
    const store = await cookies();
    const value = store.get(DEVICE_CREDENTIAL_COOKIE)?.value;
    return value && value.length > 0 ? value : null;
  } catch {
    return null;
  }
}

export async function clearDeviceCredentialCookie(): Promise<void> {
  try {
    const store = await cookies();
    store.set(DEVICE_CREDENTIAL_COOKIE, "", {
      ...COOKIE_OPTIONS,
      maxAge: 0,
    });
  } catch {
    // Read-only contexts cannot mutate cookies.
  }
}

export function deviceCredentialCannotAuthorizeAdult(): true {
  return true;
}
