import { createHash, randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Pure household-device credential helpers (Issue #75 Slice 4).
 *
 * Device mutation RPCs (issue / revoke / revoke-all) and device validation are
 * service_role-only. Callers must prove identity on the server first.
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

/**
 * Adult server path for device validation (service-role client required).
 * Mutates last_seen_at / rolling_expires_at; not granted to authenticated.
 */
export async function validateDeviceCredential(
  serviceRoleClient: RpcClient,
  rawToken: string | undefined | null,
): Promise<ValidatedDevice | null> {
  if (!rawToken || typeof rawToken !== "string" || rawToken.length < 16) {
    return null;
  }

  try {
    const { data, error } = await serviceRoleClient.rpc("validate_device_credential", {
      p_credential_hash: credentialHashParam(rawToken),
    });
    if (error || !data) return null;
    const row = Array.isArray(data) ? data[0] : data;
    if (!row || typeof row.device_id !== "string" || typeof row.household_id !== "string") {
      return null;
    }
    return { deviceId: row.device_id, householdId: row.household_id };
  } catch {
    return null;
  }
}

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
    if (!row || typeof row.device_id !== "string" || typeof row.household_id !== "string") {
      return null;
    }
    return { deviceId: row.device_id, householdId: row.household_id };
  } catch {
    return null;
  }
}

/** Kid Mode-only validator; rejects parent-mode credentials in SQL. */
export async function validateKidDeviceCredentialViaService(
  serviceRoleClient: RpcClient,
  rawToken: string | undefined | null,
): Promise<ValidatedDevice | null> {
  if (!rawToken || typeof rawToken !== "string" || rawToken.length < 16) return null;
  try {
    const { data, error } = await serviceRoleClient.rpc(
      "validate_kid_device_credential_server",
      { p_credential_hash: credentialHashParam(rawToken) },
    );
    if (error || !data) return null;
    const row = Array.isArray(data) ? data[0] : data;
    if (!row || typeof row.device_id !== "string" || typeof row.household_id !== "string") return null;
    return { deviceId: row.device_id, householdId: row.household_id };
  } catch { return null; }
}

/**
 * Strict Kid Mode validator. Parent-mode, revoked, expired, or unknown
 * credentials return null. Verifier failures throw so the HTTP boundary
 * can fail closed with 503 rather than treating an outage as a bad cookie.
 */
export async function validateKidDeviceCredentialViaServiceStrict(
  serviceRoleClient: RpcClient,
  rawToken: string | undefined | null,
): Promise<ValidatedDevice | null> {
  if (!rawToken || typeof rawToken !== "string" || rawToken.length < 16) {
    return null;
  }

  const { data, error } = await serviceRoleClient.rpc(
    "validate_kid_device_credential_server",
    { p_credential_hash: credentialHashParam(rawToken) },
  );
  if (error) throw new Error("Kid Mode device credential verification failed.");
  if (!data || (Array.isArray(data) && data.length === 0)) return null;

  const row = Array.isArray(data) ? data[0] : data;
  if (!row || typeof row.device_id !== "string" || typeof row.household_id !== "string") {
    throw new Error("Kid Mode device credential verifier returned an invalid response.");
  }
  return { deviceId: row.device_id, householdId: row.household_id };
}

/**
 * Strict service-role validation for operations that must distinguish an
 * invalid credential from an unavailable verifier. Invalid credentials return
 * null; configuration/RPC failures and malformed verifier responses throw so
 * the HTTP boundary can fail closed with a service error rather than 401.
 */
export async function validateDeviceCredentialViaServiceStrict(
  serviceRoleClient: RpcClient,
  rawToken: string | undefined | null,
): Promise<ValidatedDevice | null> {
  if (!rawToken || typeof rawToken !== "string" || rawToken.length < 16) {
    return null;
  }

  const { data, error } = await serviceRoleClient.rpc(
    "validate_device_credential_server",
    { p_credential_hash: credentialHashParam(rawToken) },
  );
  if (error) throw new Error("Device credential verification failed.");
  if (!data || (Array.isArray(data) && data.length === 0)) return null;

  const row = Array.isArray(data) ? data[0] : data;
  if (!row || typeof row.device_id !== "string" || typeof row.household_id !== "string") {
    throw new Error("Device credential verifier returned an invalid response.");
  }
  return { deviceId: row.device_id, householdId: row.household_id };
}

export async function issueHouseholdDevice(
  serviceRoleClient: RpcClient,
  userId: string,
  householdId: string,
  sessionKey: string,
): Promise<IssuedDevice | null> {
  if (!userId || !householdId || !sessionKey || sessionKey.length < 16) {
    return null;
  }

  const rawCredential = generateDeviceCredential();

  try {
    const { data, error } = await serviceRoleClient.rpc("issue_household_device", {
      p_user_id: userId,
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

export async function revokeHouseholdDevice(
  serviceRoleClient: RpcClient,
  userId: string,
  deviceId: string,
  sessionKey: string,
): Promise<boolean> {
  if (!userId || !deviceId || !sessionKey || sessionKey.length < 16) {
    return false;
  }

  try {
    const { data, error } = await serviceRoleClient.rpc("revoke_household_device", {
      p_user_id: userId,
      p_device_id: deviceId,
      p_session_key_hash: sessionKeyHashParam(sessionKey),
    });
    if (error) return false;
    return data === true;
  } catch {
    return false;
  }
}

/** Revoke devices paired by this adult only (not household-wide). */
export async function revokeAllHouseholdDevicesForCaller(
  serviceRoleClient: RpcClient,
  userId: string,
  sessionKey: string,
): Promise<number | null> {
  if (!userId || !sessionKey || sessionKey.length < 16) {
    return null;
  }

  try {
    const { data, error } = await serviceRoleClient.rpc(
      "revoke_all_household_devices_for_caller",
      {
        p_user_id: userId,
        p_session_key_hash: sessionKeyHashParam(sessionKey),
      },
    );
    if (error || typeof data !== "number") return null;
    return data;
  } catch {
    return null;
  }
}

export function deviceCredentialCannotAuthorizeAdult(): true {
  return true;
}

/**
 * Parent-only server path. Kid-mode paired devices are deliberately rejected
 * even when their household and credential are otherwise valid.
 */
export async function validateParentDeviceCredentialViaServiceStrict(
  serviceRoleClient: RpcClient,
  rawToken: string | undefined | null,
): Promise<ValidatedDevice | null> {
  if (!rawToken || typeof rawToken !== "string" || rawToken.length < 16) return null;
  const { data, error } = await serviceRoleClient.rpc(
    "validate_parent_device_credential_server",
    { p_credential_hash: credentialHashParam(rawToken) },
  );
  if (error) throw new Error("Parent device credential verification failed.");
  if (!data || (Array.isArray(data) && data.length === 0)) return null;
  const row = Array.isArray(data) ? data[0] : data;
  if (!row || typeof row.device_id !== "string" || typeof row.household_id !== "string") {
    throw new Error("Parent device verifier returned an invalid response.");
  }
  return { deviceId: row.device_id, householdId: row.household_id };
}
