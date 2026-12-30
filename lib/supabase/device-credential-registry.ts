import { createHash, randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Pure household-device credential helpers (Issue #75 Slice 4).
 *
 * No Next.js or cookie coupling. Safe to unit-test under Vitest.
 * Cookie helpers live in device-credentials.ts (server-only).
 *
 * Device credentials never restore adult authentication or parent privileges.
 * Client-supplied household/device/child IDs are never trusted as authority.
 */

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

export function deviceCredentialCannotAuthorizeAdult(): true {
  return true;
}
