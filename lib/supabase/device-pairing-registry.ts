import { createHash, randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Device pairing protocol helpers (Issue #85).
 *
 * All RPCs are service_role-only. Callers must prove identity / origin on the
 * server before invoking these helpers. Tokens and credentials are never logged.
 */

export type PairingMode = "parent" | "kid";

export type CreatedPairingRequest = {
  requestId: string;
  rawToken: string;
  expiresAt: string;
};

export type ClaimedDevice = {
  deviceId: string;
  householdId: string;
  intendedMode: PairingMode;
  rawCredential: string;
};

export type HouseholdPairingRequestRow = {
  requestId: string;
  displayName: string | null;
  intendedMode: PairingMode;
  expiresAt: string;
  status: "pending" | "approved";
};

export type HouseholdDeviceRow = {
  deviceId: string;
  displayName: string | null;
  intendedMode: PairingMode;
  createdAt: string;
  lastSeenAt: string | null;
  rollingExpiresAt: string;
  absoluteExpiresAt: string;
  revokedAt: string | null;
  pairedByUserId: string | null;
};

type RpcClient = Pick<SupabaseClient, "rpc">;

export function generatePairingToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashPairingToken(rawToken: string): Buffer {
  return createHash("sha256").update(rawToken, "utf8").digest();
}

function byteaParam(buf: Buffer): string {
  return `\\x${buf.toString("hex")}`;
}

function tokenHashParam(rawToken: string): string {
  return byteaParam(hashPairingToken(rawToken));
}

function sessionKeyHashParam(rawKey: string): string {
  return `\\x${createHash("sha256").update(rawKey, "utf8").digest("hex")}`;
}

function credentialHashParam(rawToken: string): string {
  return `\\x${createHash("sha256").update(rawToken, "utf8").digest("hex")}`;
}

export function generateDeviceCredential(): string {
  return randomBytes(32).toString("base64url");
}

export function rateBucketHashFromFingerprint(fingerprint: string): string {
  return byteaParam(createHash("sha256").update(fingerprint, "utf8").digest());
}

export async function createDevicePairingRequest(
  serviceRoleClient: RpcClient,
  intendedMode: PairingMode,
  options: { displayName?: string | null; installationId: string; rateBucketFingerprint?: string | null },
): Promise<CreatedPairingRequest | null> {
  if (intendedMode !== "parent" && intendedMode !== "kid") {
    return null;
  }

  const rawToken = generatePairingToken();
  if (!options.installationId || !/^[A-Za-z0-9_-]{40,64}$/.test(options.installationId)) return null;
  const installationHash = rateBucketHashFromFingerprint(options.installationId);
  const rateBucket = options.rateBucketFingerprint
    ? rateBucketHashFromFingerprint(options.rateBucketFingerprint)
    : installationHash;

  try {
    const { data, error } = await serviceRoleClient.rpc("create_device_pairing_request", {
      p_token_hash: tokenHashParam(rawToken),
      p_intended_mode: intendedMode,
      p_display_name: options?.displayName ?? null,
      p_rate_bucket_hash: rateBucket,
      p_installation_hash: installationHash,
    });
    if (error || !data) return null;
    const row = Array.isArray(data) ? data[0] : data;
    if (
      !row ||
      typeof row.request_id !== "string" ||
      (typeof row.expires_at !== "string" && !(row.expires_at instanceof Date))
    ) {
      return null;
    }
    const expiresAt =
      typeof row.expires_at === "string"
        ? row.expires_at
        : new Date(row.expires_at).toISOString();
    return { requestId: row.request_id, rawToken, expiresAt };
  } catch {
    return null;
  }
}

export async function approveDevicePairingRequest(
  serviceRoleClient: RpcClient,
  userId: string,
  sessionKey: string,
  householdId: string,
  requestId: string,
  rawToken: string,
): Promise<boolean> {
  if (
    !userId ||
    !sessionKey ||
    sessionKey.length < 16 ||
    !householdId ||
    !requestId ||
    !rawToken ||
    rawToken.length < 16
  ) {
    return false;
  }

  try {
    const { data, error } = await serviceRoleClient.rpc("approve_device_pairing_request", {
      p_user_id: userId,
      p_session_key_hash: sessionKeyHashParam(sessionKey),
      p_household_id: householdId,
      p_request_id: requestId,
      p_token_hash: tokenHashParam(rawToken),
    });
    if (error) return false;
    return data === true;
  } catch {
    return false;
  }
}

export async function claimDevicePairingRequest(
  serviceRoleClient: RpcClient,
  rawToken: string,
): Promise<ClaimedDevice | null> {
  if (!rawToken || rawToken.length < 16) {
    return null;
  }

  const rawCredential = generateDeviceCredential();

  try {
    const { data, error } = await serviceRoleClient.rpc("claim_device_pairing_request", {
      p_token_hash: tokenHashParam(rawToken),
      p_credential_hash: credentialHashParam(rawCredential),
    });
    if (error || !data) return null;
    const row = Array.isArray(data) ? data[0] : data;
    if (
      !row ||
      typeof row.device_id !== "string" ||
      typeof row.household_id !== "string" ||
      (row.intended_mode !== "parent" && row.intended_mode !== "kid")
    ) {
      return null;
    }
    return {
      deviceId: row.device_id,
      householdId: row.household_id,
      intendedMode: row.intended_mode,
      rawCredential,
    };
  } catch {
    return null;
  }
}

export async function revokeDeviceAfterFailedClaim(serviceRoleClient: RpcClient, deviceId: string): Promise<boolean> {
  if (!deviceId) return false;
  try { const { data, error } = await serviceRoleClient.rpc("revoke_device_after_failed_claim", { p_device_id: deviceId }); return !error && data === true; }
  catch { return false; }
}

export async function renameHouseholdDevice(serviceRoleClient: RpcClient, userId: string, sessionKey: string, householdId: string, deviceId: string, displayName: string): Promise<boolean> {
  if (!userId || !sessionKey || sessionKey.length < 16 || !householdId || !deviceId || !displayName.trim() || displayName.length > 80) return false;
  try { const { data, error } = await serviceRoleClient.rpc("rename_household_device", { p_user_id: userId, p_session_key_hash: sessionKeyHashParam(sessionKey), p_household_id: householdId, p_device_id: deviceId, p_display_name: displayName.trim() }); return !error && data === true; }
  catch { return false; }
}

export async function cancelDevicePairingRequest(
  serviceRoleClient: RpcClient,
  userId: string,
  sessionKey: string,
  householdId: string,
  requestId: string,
): Promise<boolean> {
  if (!userId || !sessionKey || sessionKey.length < 16 || !householdId || !requestId) {
    return false;
  }

  try {
    const { data, error } = await serviceRoleClient.rpc("cancel_device_pairing_request", {
      p_user_id: userId,
      p_session_key_hash: sessionKeyHashParam(sessionKey),
      p_household_id: householdId,
      p_request_id: requestId,
    });
    if (error) return false;
    return data === true;
  } catch {
    return false;
  }
}

export async function bindPendingPairingRequestHousehold(
  serviceRoleClient: RpcClient,
  requestId: string,
  householdId: string,
): Promise<boolean> {
  if (!requestId || !householdId) return false;
  try {
    const { data, error } = await serviceRoleClient.rpc("bind_pending_pairing_request_household", {
      p_request_id: requestId,
      p_household_id: householdId,
    });
    return !error && data === true;
  } catch {
    return false;
  }
}

export async function listHouseholdPairingRequests(
  serviceRoleClient: RpcClient,
  userId: string,
  sessionKey: string,
  householdId: string,
): Promise<HouseholdPairingRequestRow[] | null> {
  if (!userId || !sessionKey || sessionKey.length < 16 || !householdId) return null;
  try {
    const { data, error } = await serviceRoleClient.rpc("list_household_pairing_requests", {
      p_user_id: userId,
      p_session_key_hash: sessionKeyHashParam(sessionKey),
      p_household_id: householdId,
    });
    if (error) return null;
    if (!data || !Array.isArray(data)) return [];
    const rows: HouseholdPairingRequestRow[] = [];
    for (const row of data) {
      if (!row || typeof row !== "object") continue;
      const r = row as Record<string, unknown>;
      if (typeof r.request_id !== "string") continue;
      if (r.intended_mode !== "parent" && r.intended_mode !== "kid") continue;
      if (r.request_status !== "pending" && r.request_status !== "approved") continue;
      rows.push({
        requestId: r.request_id,
        displayName: typeof r.display_name === "string" ? r.display_name : null,
        intendedMode: r.intended_mode,
        expiresAt: typeof r.expires_at === "string"
          ? r.expires_at
          : r.expires_at instanceof Date
            ? r.expires_at.toISOString()
            : "",
        status: r.request_status,
      });
    }
    return rows;
  } catch {
    return null;
  }
}

export async function listHouseholdDevices(
  serviceRoleClient: RpcClient,
  userId: string,
  sessionKey: string,
  householdId: string,
): Promise<HouseholdDeviceRow[] | null> {
  if (!userId || !sessionKey || sessionKey.length < 16 || !householdId) {
    return null;
  }

  try {
    const { data, error } = await serviceRoleClient.rpc("list_household_devices", {
      p_user_id: userId,
      p_session_key_hash: sessionKeyHashParam(sessionKey),
      p_household_id: householdId,
    });
    if (error) return null;
    if (!data || !Array.isArray(data)) return [];

    const rows: HouseholdDeviceRow[] = [];
    for (const row of data) {
      if (!row || typeof row !== "object") continue;
      const r = row as Record<string, unknown>;
      if (typeof r.device_id !== "string") continue;
      if (r.intended_mode !== "parent" && r.intended_mode !== "kid") continue;
      rows.push({
        deviceId: r.device_id,
        displayName: typeof r.display_name === "string" ? r.display_name : null,
        intendedMode: r.intended_mode,
        createdAt:
          typeof r.created_at === "string"
            ? r.created_at
            : r.created_at instanceof Date
              ? r.created_at.toISOString()
              : "",
        lastSeenAt:
          typeof r.last_seen_at === "string"
            ? r.last_seen_at
            : r.last_seen_at instanceof Date
              ? r.last_seen_at.toISOString()
              : null,
        rollingExpiresAt:
          typeof r.rolling_expires_at === "string"
            ? r.rolling_expires_at
            : r.rolling_expires_at instanceof Date
              ? r.rolling_expires_at.toISOString()
              : "",
        absoluteExpiresAt:
          typeof r.absolute_expires_at === "string"
            ? r.absolute_expires_at
            : r.absolute_expires_at instanceof Date
              ? r.absolute_expires_at.toISOString()
              : "",
        revokedAt:
          typeof r.revoked_at === "string"
            ? r.revoked_at
            : r.revoked_at instanceof Date
              ? r.revoked_at.toISOString()
              : null,
        pairedByUserId:
          typeof r.paired_by_user_id === "string" ? r.paired_by_user_id : null,
      });
    }
    return rows;
  } catch {
    return null;
  }
}

export type PairingPreview = {
  requestId: string;
  intendedMode: PairingMode;
  displayName: string | null;
  expiresAt: string;
  status: "pending" | "approved" | "claimed" | "cancelled" | "expired";
};

export async function previewDevicePairingRequest(
  serviceRoleClient: RpcClient,
  userId: string,
  sessionKey: string,
  householdId: string,
  requestId: string,
  rawToken: string,
): Promise<PairingPreview | null> {
  if (!userId || !sessionKey || sessionKey.length < 16 || !householdId || !requestId || !rawToken) {
    return null;
  }
  try {
    const { data, error } = await serviceRoleClient.rpc("preview_device_pairing_request", {
      p_user_id: userId,
      p_session_key_hash: sessionKeyHashParam(sessionKey),
      p_household_id: householdId,
      p_request_id: requestId,
      p_token_hash: tokenHashParam(rawToken),
    });
    if (error || !Array.isArray(data) || data.length === 0) return null;
    const row = data[0] as Record<string, unknown>;
    if (typeof row.request_id !== "string") return null;
    if (row.intended_mode !== "parent" && row.intended_mode !== "kid") return null;
    const status = row.request_status;
    if (
      status !== "pending" &&
      status !== "approved" &&
      status !== "claimed" &&
      status !== "cancelled" &&
      status !== "expired"
    ) {
      return null;
    }
    return {
      requestId: row.request_id,
      intendedMode: row.intended_mode,
      displayName: typeof row.display_name === "string" ? row.display_name : null,
      expiresAt: typeof row.expires_at === "string" ? row.expires_at : "",
      status,
    };
  } catch {
    return null;
  }
}

export async function approveKidDevicePairingRequest(
  serviceRoleClient: RpcClient,
  userId: string,
  sessionKey: string,
  householdId: string,
  requestId: string,
  rawToken: string,
): Promise<boolean> {
  if (!userId || !sessionKey || sessionKey.length < 16 || !householdId || !requestId || !rawToken) {
    return false;
  }
  try {
    const { data, error } = await serviceRoleClient.rpc("approve_kid_device_pairing_request", {
      p_user_id: userId,
      p_session_key_hash: sessionKeyHashParam(sessionKey),
      p_household_id: householdId,
      p_request_id: requestId,
      p_token_hash: tokenHashParam(rawToken),
    });
    if (error) return false;
    return data === true;
  } catch {
    return false;
  }
}
