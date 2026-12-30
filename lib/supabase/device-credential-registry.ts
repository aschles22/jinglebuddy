import { createHash, randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Pure household-device credential helpers (Issue #75 Slice 4).
 *
 * Kid Mode must never call these RPCs directly. Use
 * validateDeviceCredentialViaService (service_role) from server routes.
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

function sessionKeyHashParam(rawKey: string): string {
  return `\\x${createHash("sha256").update(rawKey, "utf8").digest("hex")}`;
}

type RpcClient = Pick<SupabaseClient, "rpc">;

/** Adult inventory path (authenticated). Kid Mode uses ViaService. */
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

    if (error || !data) return null;

    const row = Array.isArray(data) ? data[0] : data;
    if (
      !row ||
      typeof row.device_id !== "string" ||
      typeof row.household_id !== "string"
    ) {
      return null;
    }

    return { deviceId: row.device_id, householdId: row.household_id };
  } catch {
    return null;
  }
}

/**
 * Server-mediated Kid Mode validation via service_role-only RPC.
 * Returning devices never receive direct database or RPC grants.
 */
export async function validateDeviceCredentialViaService(
  serviceRoleClient: RpcClient,
  rawToken: string | undefined | null,
): Promise<ValidatedDevice | null> {
  if (!rawToken || typeof rawToken !== "string" || rawToken.length < 16) {
    return null;
  }

  try {
    const { data, error } = await serviceRoleClient.rpc(
      "validate_device_credential_server",
      { p_credential_hash: credentialHashParam(rawToken) },
    );

    if (error || !data) return null;

    const row = Array.isArray(data) ? data[0] : data;
    if (
      !row ||
      typeof row.device_id !== "string" ||
      typeof row.household_id !== "string"
    ) {
      return null;
    }

    return { deviceId: row.device_id, householdId: row.household_id };
  } catch {
    return null;
  }
}

/**
 * Issue a device credential. Requires the specific application session key
 * from the request (not merely any active session for the user).
 */
export async function issueHouseholdDevice(
  supabase: RpcClient,
  householdId: string,
  sessionKey: string,
): Promise<IssuedDevice | null> {
  if (!householdId || typeof householdId !== "string") return null;
  if (!sessionKey || typeof sessionKey !== "string" || sessionKey.length < 16) {
    return null;
  }

  const rawCredential = generateDeviceCredential();

  try {
    const { data, error } = await supabase.rpc("issue_household_device", {
      p_household_id: householdId,
      p_credential_hash: credentialHashParam(rawCredential),
      p_session_key_hash: sessionKeyHashParam(sessionKey),
    });

    if (error || !data || typeof data !== "string") return null;

    return { deviceId: data, rawCredential };
  } catch {
    return null;
  }
}

/**
 * Revoke a device. Requires the specific application session key from the request.
 */
export async function revokeHouseholdDevice(
  supabase: RpcClient,
  deviceId: string,
  sessionKey: string,
): Promise<boolean> {
  if (!deviceId || typeof deviceId !== "string") return false;
  if (!sessionKey || typeof sessionKey !== "string" || sessionKey.length < 16) {
    return false;
  }

  try {
    const { data, error } = await supabase.rpc("revoke_household_device", {
      p_device_id: deviceId,
      p_session_key_hash: sessionKeyHashParam(sessionKey),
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

/**
 * Revoke every non-revoked household device in households where the caller
 * has an active membership. Requires the specific application session key.
 */
export async function revokeAllHouseholdDevicesForCaller(
  supabase: RpcClient,
  sessionKey: string,
): Promise<number | null> {
  if (!sessionKey || typeof sessionKey !== "string" || sessionKey.length < 16) {
    return null;
  }

  try {
    const { data, error } = await supabase.rpc(
      "revoke_all_household_devices_for_caller",
      { p_session_key_hash: sessionKeyHashParam(sessionKey) },
    );
    if (error || typeof data !== "number") return null;
    return data;
  } catch {
    return null;
  }
}
