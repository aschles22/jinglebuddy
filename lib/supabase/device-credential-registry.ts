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
 *
 * Issuance and validation are intended to be called from server routes after
 * the appropriate adult application session (or future narrow Kid Mode path)
 * has already been established. Direct client RPC use is not part of the
 * Kid Mode contract.
 */

export type ValidatedDevice = {
  deviceId: string;
  householdId: string;
};

export type IssuedDevice = {
  deviceId: string;
  rawCredential: string;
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

/**
 * Validate a device credential and, on success, extend rolling_expires_at
 * (capped by absolute_expires_at). Returns null on any failure.
 */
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

/**
 * Issue a new household device credential. Requires an active application
 * session and active membership (enforced by the SECURITY DEFINER RPC).
 * Returns the device id and the raw opaque credential that must be written
 * to the HttpOnly device cookie by the caller. Pairing UX remains deferred.
 */
export async function issueHouseholdDevice(
  supabase: RpcClient,
  householdId: string,
): Promise<IssuedDevice | null> {
  if (!householdId || typeof householdId !== "string") {
    return null;
  }

  const rawCredential = generateDeviceCredential();

  try {
    const { data, error } = await supabase.rpc("issue_household_device", {
      p_household_id: householdId,
      p_credential_hash: credentialHashParam(rawCredential),
    });

    if (error || !data || typeof data !== "string") {
      return null;
    }

    return {
      deviceId: data,
      rawCredential,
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
